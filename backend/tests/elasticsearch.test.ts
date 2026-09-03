import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { elasticsearchClient } from '../src/config/elasticsearch';
import { elasticsearchService, EMAILS_INDEX_NAME, EmailDocument } from '../src/services/elasticsearch.service';
import { prisma } from '../src/config/db';
import { redisClient, redisConnection } from '../src/config/redis';

describe('Elasticsearch Search Engine Pipeline', () => {
  const uniqueTag = `test-${Date.now()}`;

  const sampleDocs: EmailDocument[] = [
    {
      emailId: `doc-1-${uniqueTag}`,
      campaignId: `camp-1-${uniqueTag}`,
      userId: `user-1-${uniqueTag}`,
      senderEmail: 'sales@reachinbox.ai',
      recipientEmail: `alex.${uniqueTag}@enterprise.org`,
      subject: `Exclusive Growth Partnership with ${uniqueTag}`,
      body: 'Accelerate your outbound pipeline with high deliverability and BullMQ queuing.',
      status: 'SCHEDULED',
      scheduledAt: new Date().toISOString(),
    },
    {
      emailId: `doc-2-${uniqueTag}`,
      campaignId: `camp-1-${uniqueTag}`,
      userId: `user-1-${uniqueTag}`,
      senderEmail: 'marketing@reachinbox.ai',
      recipientEmail: `sarah.${uniqueTag}@techcorp.io`,
      subject: 'Quarterly Infrastructure Diagnostic Report',
      body: 'Detailed telemetry metrics across Elasticsearch clusters and Redis queues.',
      status: 'SENT',
      scheduledAt: new Date().toISOString(),
      sentAt: new Date().toISOString(),
      etherealPreviewUrl: 'https://ethereal.email/message/test-preview-123',
    },
  ];

  beforeAll(async () => {
    await elasticsearchService.initEmailIndex();
    await elasticsearchService.bulkIndexEmails(sampleDocs);
  });

  afterAll(async () => {
    try {
      await elasticsearchClient.deleteByQuery({
        index: EMAILS_INDEX_NAME,
        body: {
          query: {
            bool: {
              should: sampleDocs.map((doc) => ({ term: { emailId: doc.emailId } })),
            },
          },
        },
        refresh: true,
      });
    } catch {
      // Ignore cleanup error in test
    }
    await prisma.$disconnect();
    await redisClient.quit();
    await redisConnection.quit();
  });

  it('initEmailIndex should ensure emails_index exists in Elasticsearch cluster', async () => {
    const exists = await elasticsearchClient.indices.exists({
      index: EMAILS_INDEX_NAME,
    });
    expect(exists).toBe(true);
  });

  it('searchEmails should match by exact recipient email', async () => {
    const result = await elasticsearchService.searchEmails(`alex.${uniqueTag}@enterprise.org`);
    expect(result.total).toBeGreaterThanOrEqual(1);
    expect(result.items.some((item) => item.emailId === sampleDocs[0].emailId)).toBe(true);
  });

  it('searchEmails should match by subject text keywords', async () => {
    const result = await elasticsearchService.searchEmails('Infrastructure Diagnostic');
    expect(result.total).toBeGreaterThanOrEqual(1);
    expect(result.items.some((item) => item.emailId === sampleDocs[1].emailId)).toBe(true);
  });

  it('searchEmails should match by body text content', async () => {
    const result = await elasticsearchService.searchEmails('deliverability pipeline');
    expect(result.total).toBeGreaterThanOrEqual(1);
    expect(result.items.some((item) => item.emailId === sampleDocs[0].emailId)).toBe(true);
  });

  it('searchEmails should handle typos via fuzzy matching (AUTO fuzziness)', async () => {
    // Intentional typo: "telemetri" instead of "telemetry"
    const result = await elasticsearchService.searchEmails('telemetri');
    expect(result.total).toBeGreaterThanOrEqual(1);
    expect(result.items.some((item) => item.emailId === sampleDocs[1].emailId)).toBe(true);
  });

  it('updateEmailStatus should synchronize status mutations to Elasticsearch', async () => {
    await elasticsearchService.updateEmailStatus(
      sampleDocs[0].emailId,
      'SENT',
      new Date(),
      'https://ethereal.email/message/live-mock-url'
    );

    const check = await elasticsearchService.searchEmails(sampleDocs[0].recipientEmail);
    const updatedDoc = check.items.find((i) => i.emailId === sampleDocs[0].emailId);

    expect(updatedDoc).toBeDefined();
    expect(updatedDoc?.status).toBe('SENT');
    expect(updatedDoc?.etherealPreviewUrl).toBe('https://ethereal.email/message/live-mock-url');
  });

  it('GET /api/emails/search should return paginated search hits via REST API', async () => {
    const res = await request(app).get(`/api/emails/search?q=${encodeURIComponent(uniqueTag)}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toBeDefined();
    expect(res.body.pagination.total).toBeGreaterThanOrEqual(1);
  });
});
