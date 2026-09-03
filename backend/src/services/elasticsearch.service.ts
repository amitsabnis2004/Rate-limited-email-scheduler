import { elasticsearchClient } from '../config/elasticsearch';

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

      const cleanQuery = queryText.trim();
      if (!cleanQuery) {
        return { items: [], total: 0, page, limit, totalPages: 0 };
      }

      const response = await elasticsearchClient.search<EmailDocument>({
        index: EMAILS_INDEX_NAME,
        from,
        size: limit,
        body: {
          query: {
            bool: {
              must: [
                {
                  multi_match: {
                    query: cleanQuery,
                    fields: [
                      'recipientEmail^3',
                      'recipientEmail.keyword^4',
                      'subject^2',
                      'body^1',
                      'senderEmail^1',
                    ],
                    fuzziness: 'AUTO',
                    operator: 'or',
                  },
                },
              ],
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
      console.error(`[Elasticsearch] Search query failed: ${error.message}`);
      return { items: [], total: 0, page, limit, totalPages: 0 };
    }
  }
}

export const elasticsearchService = new ElasticsearchService();
