import { elasticsearchClient } from '../config/elasticsearch';
import { prisma } from '../config/db';

export const EMAILS_INDEX_NAME = 'emails_index';

export interface EmailDocument {
  emailId: string;
  campaignId: string;
  userId: string;
  senderEmail: string;
  recipientEmail: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: string;
  sentAt?: string | null;
  etherealPreviewUrl?: string | null;
  errorMessage?: string | null;
}

export class ElasticsearchService {
  private indexInitialized = false;

  /**
   * Initializes the emails_index with optimal mappings for relevance and fuzzy search.
   */
  public async initEmailIndex(): Promise<void> {
    if (this.indexInitialized) return;

    try {
      const exists = await elasticsearchClient.indices.exists({
        index: EMAILS_INDEX_NAME,
      });

      if (!exists) {
        await elasticsearchClient.indices.create({
          index: EMAILS_INDEX_NAME,
          body: {
            settings: {
              number_of_shards: 1,
              number_of_replicas: 0,
              analysis: {
                analyzer: {
                  email_analyzer: {
                    type: 'custom',
                    tokenizer: 'uax_url_email',
                    filter: ['lowercase'],
                  },
                },
              },
            },
            mappings: {
              properties: {
                emailId: { type: 'keyword' },
                campaignId: { type: 'keyword' },
                userId: { type: 'keyword' },
                senderEmail: {
                  type: 'text',
                  analyzer: 'email_analyzer',
                  fields: { keyword: { type: 'keyword' } },
                },
                recipientEmail: {
                  type: 'text',
                  analyzer: 'email_analyzer',
                  fields: { keyword: { type: 'keyword' } },
                },
                subject: {
                  type: 'text',
                  analyzer: 'standard',
                  fields: { keyword: { type: 'keyword' } },
                },
                body: {
                  type: 'text',
                  analyzer: 'standard',
                },
                status: { type: 'keyword' },
                scheduledAt: { type: 'date' },
                sentAt: { type: 'date' },
                etherealPreviewUrl: { type: 'keyword' },
                errorMessage: { type: 'text' },
              },
            },
          },
        });
        console.log(`[Elasticsearch] Index '${EMAILS_INDEX_NAME}' created with schema mapping.`);
      }
      this.indexInitialized = true;
    } catch (error: any) {
      console.warn(`[Elasticsearch] Failed creating index: ${error.message}`);
    }
  }

  /**
   * Bulk indexes a batch of emails atomically.
   */
  public async bulkIndexEmails(documents: EmailDocument[]): Promise<void> {
    if (!documents.length) return;

    try {
      await this.initEmailIndex();

      const operations = documents.flatMap((doc) => [
        { index: { _index: EMAILS_INDEX_NAME, _id: doc.emailId } },
        doc,
      ]);

      const bulkResponse = await elasticsearchClient.bulk({
        refresh: true, // Make documents immediately searchable
        operations,
      });

      if (bulkResponse.errors) {
        console.error('[Elasticsearch] Some documents failed bulk indexing.');
      }
    } catch (error: any) {
      console.warn(`[Elasticsearch] Bulk indexing error: ${error.message}`);
    }
  }

  /**
   * Updates an existing email document's delivery status in Elasticsearch.
   */
  public async updateEmailStatus(
    emailId: string,
    status: string,
    sentAt?: Date | null,
    etherealPreviewUrl?: string | null,
    errorMessage?: string | null
  ): Promise<void> {
    try {
      await elasticsearchClient.update({
        index: EMAILS_INDEX_NAME,
        id: emailId,
        refresh: true,
        doc: {
          status,
          ...(sentAt ? { sentAt: sentAt.toISOString() } : {}),
          ...(etherealPreviewUrl !== undefined ? { etherealPreviewUrl } : {}),
          ...(errorMessage !== undefined ? { errorMessage } : {}),
        },
      });
    } catch (error: any) {
      // Document may not exist in ES or cluster is offline; log warning without throwing
      console.warn(`[Elasticsearch] Could not update status for doc ${emailId}: ${error.message}`);
    }
  }

  /**
   * Executes multi-field weighted full-text search with typo tolerance (fuzzy matching).
   * Short queries (1-2 chars) are handled via prefix matching since Elasticsearch
   * AUTO fuzziness only activates for terms of 3+ characters.
   */
  public async searchEmails(
    queryText: string,
    options: { page?: number; limit?: number; userId?: string } = {}
  ): Promise<{
    items: EmailDocument[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const from = (page - 1) * limit;

    try {
      await this.initEmailIndex();

      const cleanQuery = queryText.trim().toLowerCase();
      if (!cleanQuery) {
        return { items: [], total: 0, page, limit, totalPages: 0 };
      }

      // For very short queries (1-2 chars), prefix matching gives better UX
      // than fuzzy which requires minimum 3 chars for AUTO fuzziness.
      const isShortQuery = cleanQuery.length <= 2;

      const shouldClauses: object[] = [
        // Full fuzzy multi-match for complete/partial words (3+ chars effective)
        {
          multi_match: {
            query: cleanQuery,
            fields: [
              'recipientEmail^3',
              'subject^2',
              'body^1',
              'senderEmail^1',
            ],
            fuzziness: isShortQuery ? 0 : 'AUTO',
            operator: 'or',
            minimum_should_match: 1,
          },
        },
        // Prefix match on keyword fields for instant 1-2 char results
        {
          prefix: {
            'recipientEmail.keyword': {
              value: cleanQuery,
              boost: 4,
            },
          },
        },
        {
          prefix: {
            'subject.keyword': {
              value: cleanQuery,
              boost: 2,
            },
          },
        },
        // Wildcard for mid-string partial matching (e.g. typing "lead" matches "second-lead")
        {
          wildcard: {
            'recipientEmail': {
              value: `*${cleanQuery}*`,
              boost: 2,
            },
          },
        },
        {
          wildcard: {
            'subject': {
              value: `*${cleanQuery}*`,
              boost: 1.5,
            },
          },
        },
      ];

      const response = await elasticsearchClient.search<EmailDocument>({
        index: EMAILS_INDEX_NAME,
        from,
        size: limit,
        body: {
          query: {
            bool: {
              should: shouldClauses,
              minimum_should_match: 1,
              ...(options.userId
                ? {
                    filter: [{ term: { userId: options.userId } }],
                  }
                : {}),
            },
          },
          highlight: {
            fields: {
              subject: {},
              body: {},
              recipientEmail: {},
            },
          },
        },
      });

      const totalHits =
        typeof response.hits.total === 'number'
          ? response.hits.total
          : response.hits.total?.value || 0;

      const items: EmailDocument[] = response.hits.hits.map((hit) => hit._source as EmailDocument);

      return {
        items,
        total: totalHits,
        page,
        limit,
        totalPages: Math.ceil(totalHits / limit),
      };
    } catch (error: any) {
      console.error(`[Elasticsearch] Search query failed: ${error.message}. Falling back to PostgreSQL search.`);
      
      try {
        const fallbackQuery = queryText.trim();
        const fallbackItems = await prisma.email.findMany({
          where: {
            userId: options.userId,
            OR: [
              { subject: { contains: fallbackQuery, mode: 'insensitive' } },
              { body: { contains: fallbackQuery, mode: 'insensitive' } },
              { recipientEmail: { contains: fallbackQuery, mode: 'insensitive' } }
            ]
          },
          skip: from,
          take: limit,
          orderBy: { scheduledAt: 'desc' }
        });

        const totalCount = await prisma.email.count({
          where: {
            userId: options.userId,
            OR: [
              { subject: { contains: fallbackQuery, mode: 'insensitive' } },
              { body: { contains: fallbackQuery, mode: 'insensitive' } },
              { recipientEmail: { contains: fallbackQuery, mode: 'insensitive' } }
            ]
          }
        });

        // Map it to EmailDocument format expected by frontend
        const mappedItems: EmailDocument[] = fallbackItems.map((item) => ({
          emailId: item.id,
          campaignId: item.campaignId,
          userId: item.userId,
          senderEmail: '', // Not used by search UI
          recipientEmail: item.recipientEmail,
          subject: item.subject,
          body: item.body,
          status: item.status,
          scheduledAt: item.scheduledAt.toISOString(),
          sentAt: item.sentAt?.toISOString() || null,
          etherealPreviewUrl: item.etherealPreviewUrl || null,
          errorMessage: item.errorMessage || null,
        }));

        return {
          items: mappedItems,
          total: totalCount,
          page,
          limit,
          totalPages: Math.ceil(totalCount / limit)
        };
      } catch (fallbackError) {
        return { items: [], total: 0, page, limit, totalPages: 0 };
      }
    }
  }
}

export const elasticsearchService = new ElasticsearchService();
