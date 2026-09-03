import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/db';
import { redisClient, redisConnection } from '../src/config/redis';
import { emailQueue } from '../src/queues/email.queue';
import { startEmailWorker, stopEmailWorker } from '../src/workers/email.worker';

describe('Email Scheduling & Queue Pipeline', () => {
  beforeAll(async () => {
    // Ensure clean queue state for test
    await emailQueue.drain();
  });

  afterAll(async () => {
    await stopEmailWorker();
    await emailQueue.close();
    await prisma.$disconnect();
    await redisClient.quit();
    await redisConnection.quit();
  });

  it('POST /api/emails/schedule should validate input payload schema', async () => {
    const invalidPayload = {
      senderEmail: 'invalid-email',
      subject: '',
      body: '',
      leads: [],
    };

    const res = await request(app).post('/api/emails/schedule').send(invalidPayload);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('Validation Error');
  });

  it('POST /api/emails/schedule should schedule emails with staggered delays and register BullMQ jobs', async () => {
    const payload = {
      senderEmail: 'scheduler-test@reachinbox.ai',
      subject: 'Integration Test Campaign',
      body: 'Testing delay staggering and BullMQ persistence.',
      leads: ['lead-alpha@example.com', 'lead-beta@example.com'],
      delayBetweenSendsSec: 2,
    };

    const res = await request(app).post('/api/emails/schedule').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalScheduled).toBe(2);
    expect(res.body.data.campaignId).toBeDefined();

    const campaignId = res.body.data.campaignId;

    // Verify records created in PostgreSQL
    const scheduledRecords = await prisma.email.findMany({
      where: { campaignId },
      orderBy: { scheduledAt: 'asc' },
    });

    expect(scheduledRecords.length).toBe(2);
    expect(scheduledRecords[0].status).toBe('SCHEDULED');
    expect(scheduledRecords[1].status).toBe('SCHEDULED');

    // Verify staggered time gap: scheduledAt of lead 2 should be exactly 2 seconds after lead 1
    const timeDiffMs = scheduledRecords[1].scheduledAt.getTime() - scheduledRecords[0].scheduledAt.getTime();
    expect(timeDiffMs).toBe(2000);

    // Verify jobs registered in BullMQ
    const job1 = await emailQueue.getJob(scheduledRecords[0].id);
    const job2 = await emailQueue.getJob(scheduledRecords[1].id);

    expect(job1).not.toBeNull();
    expect(job2).not.toBeNull();
    expect(job1?.id).toBe(scheduledRecords[0].id);
    expect(job2?.id).toBe(scheduledRecords[1].id);
  });

  it('GET /api/emails/scheduled should list scheduled dispatches', async () => {
    const res = await request(app).get('/api/emails/scheduled');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toBeDefined();
  });

  it('BullMQ worker should process scheduled jobs and transition status to SENT with preview URL', async () => {
    // Schedule a zero-delay email for immediate worker processing
    const payload = {
      senderEmail: 'instant-dispatch@reachinbox.ai',
      subject: 'Instant Delivery Test',
      body: 'Testing worker processing and Ethereal preview link generation.',
      leads: ['instant-lead@example.com'],
      delayBetweenSendsSec: 0,
    };

    const scheduleRes = await request(app).post('/api/emails/schedule').send(payload);
    expect(scheduleRes.status).toBe(201);

    const emailRecord = await prisma.email.findFirst({
      where: { campaignId: scheduleRes.body.data.campaignId },
    });
    expect(emailRecord).not.toBeNull();

    // Start worker to consume the job
    const worker = startEmailWorker();

    // Wait for the job to be consumed and processed
    let attempts = 0;
    let updatedRecord = null;
    while (attempts < 20) {
      await new Promise((r) => setTimeout(r, 1000));
      updatedRecord = await prisma.email.findUnique({
        where: { id: emailRecord!.id },
      });
      if (updatedRecord?.status === 'SENT') {
        break;
      }
      attempts++;
    }

    expect(updatedRecord?.status).toBe('SENT');
    expect(updatedRecord?.sentAt).not.toBeNull();
    // Ethereal preview URL should either be a string or null (if network constrained)
    if (updatedRecord?.etherealPreviewUrl) {
      expect(updatedRecord.etherealPreviewUrl).toContain('https://ethereal.email');
    }
  }, 30000);
});
