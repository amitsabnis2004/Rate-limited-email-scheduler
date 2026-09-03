import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/db';
import { redisClient, redisConnection } from '../src/config/redis';
import { emailQueue } from '../src/queues/email.queue';
import { rateLimiterService } from '../src/services/rateLimiter.service';
import { slackService } from '../src/services/slack.service';
import { startEmailWorker, stopEmailWorker } from '../src/workers/email.worker';

describe('Distributed Rate Limiting & Slack Integration Pipeline', () => {
  const testSender = `rate-test-${Date.now()}@reachinbox.ai`;

  beforeAll(async () => {
    await emailQueue.drain();
    await rateLimiterService.resetLimit(testSender);
  });

  afterAll(async () => {
    await stopEmailWorker();
    await emailQueue.close();
    await rateLimiterService.resetLimit(testSender);
    await prisma.$disconnect();
    await redisClient.quit();
    await redisConnection.quit();
  });

  it('rateLimiterService should accurately enforce limit threshold and identify first overflow', async () => {
    const limit = 2;

    // Call 1: within quota
    const res1 = await rateLimiterService.checkAndIncrement(testSender, limit);
    expect(res1.allowed).toBe(true);
    expect(res1.currentCount).toBe(1);
    expect(res1.isFirstOverflow).toBe(false);

    // Call 2: reaches exact quota
    const res2 = await rateLimiterService.checkAndIncrement(testSender, limit);
    expect(res2.allowed).toBe(true);
    expect(res2.currentCount).toBe(2);
    expect(res2.isFirstOverflow).toBe(false);

    // Call 3: breaches quota (first overflow)
    const res3 = await rateLimiterService.checkAndIncrement(testSender, limit);
    expect(res3.allowed).toBe(false);
    expect(res3.currentCount).toBe(3);
    expect(res3.isFirstOverflow).toBe(true);
    expect(res3.nextWindowEpoch).toBeGreaterThan(Date.now());

    // Call 4: subsequent overflow (isFirstOverflow must be false to prevent alert spam)
    const res4 = await rateLimiterService.checkAndIncrement(testSender, limit);
    expect(res4.allowed).toBe(false);
    expect(res4.currentCount).toBe(4);
    expect(res4.isFirstOverflow).toBe(false);
  });

  it('GET /api/slack/auth and GET /api/slack/status should return valid responses', async () => {
    const authRes = await request(app).get('/api/slack/auth');
    expect(authRes.status).toBe(200);
    expect(authRes.body.success).toBe(true);
    expect(authRes.body.url).toBeDefined();

    const statusRes = await request(app).get('/api/slack/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.success).toBe(true);
    expect(statusRes.body.data).toHaveProperty('connected');
  });

  it('BullMQ worker should reschedule overflowing emails and trigger Slack alert', async () => {
    const overflowSender = `overflow-sender-${Date.now()}@reachinbox.ai`;
    await rateLimiterService.resetLimit(overflowSender);
    slackService.alertEvents = [];

    // Schedule 2 emails with hourlyLimit = 1
    const payload = {
      senderEmail: overflowSender,
      subject: 'Quota Rollover Test',
      body: 'Testing lossless rescheduling and Slack alerts.',
      leads: ['first-lead@example.com', 'second-lead@example.com'],
      delayBetweenSendsSec: 0,
      hourlyLimit: 1,
    };

    const scheduleRes = await request(app).post('/api/emails/schedule').send(payload);
    expect(scheduleRes.status).toBe(201);

    const campaignId = scheduleRes.body.data.campaignId;
    const emails = await prisma.email.findMany({
      where: { campaignId },
      orderBy: { scheduledAt: 'asc' },
    });
    expect(emails.length).toBe(2);

    // Start worker to consume the batch
    const worker = startEmailWorker();

    // Wait for the worker to process both emails
    let attempts = 0;
    let email1 = null;
    let email2 = null;

    while (attempts < 25) {
      await new Promise((r) => setTimeout(r, 1000));
      email1 = await prisma.email.findUnique({ where: { id: emails[0].id } });
      email2 = await prisma.email.findUnique({ where: { id: emails[1].id } });

      if (email1?.status === 'SENT' && email2?.status === 'RATE_LIMITED_RESCHEDULED') {
        break;
      }
      attempts++;
    }

    // Email 1 should be successfully SENT
    expect(email1?.status).toBe('SENT');
    expect(email1?.sentAt).not.toBeNull();

    // Email 2 should be losslessly RESCHEDULED to next hour window
    expect(email2?.status).toBe('RATE_LIMITED_RESCHEDULED');
    expect(email2?.scheduledAt.getTime()).toBeGreaterThan(Date.now() + 60000); // At least 1 min in future

    // Slack alert should have fired exactly once
    expect(slackService.alertEvents.length).toBe(1);
    expect(slackService.alertEvents[0].senderEmail).toBe(overflowSender);
    expect(slackService.alertEvents[0].limit).toBe(1);
  }, 35000);
});
