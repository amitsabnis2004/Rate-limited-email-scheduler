import { Worker, Job, DelayedError } from 'bullmq';
import { redisConnection } from '../config/redis';
import { prisma } from '../config/db';
import { mailerService } from '../services/mailer.service';
import { rateLimiterService } from '../services/rateLimiter.service';
import { slackService } from '../services/slack.service';
import { elasticsearchService } from '../services/elasticsearch.service';
import { EMAIL_QUEUE_NAME, EmailJobData } from '../queues/email.queue';
import { env } from '../config/env';

let emailWorker: Worker<EmailJobData> | null = null;

async function processEmailJob(
  job: Job<EmailJobData>,
  token?: string
): Promise<{ previewUrl: string | null; rateLimited?: boolean }> {
  const { emailId, senderEmail, recipientEmail, subject, body, hourlyLimit } = job.data;

  // 1. Idempotency check: Verify database state before sending
  const emailRecord = await prisma.email.findUnique({
    where: { id: emailId },
  });

  if (!emailRecord) {
    console.warn(`[Worker] Record for emailId ${emailId} not found. Skipping.`);
    return { previewUrl: null };
  }

  if (emailRecord.status === 'SENT') {
    console.log(`[Worker] Email ${emailId} already SENT. Skipping to prevent duplicate dispatch.`);
    return { previewUrl: emailRecord.etherealPreviewUrl };
  }

  // 2. Distributed Hourly Rate Limiting Check
  const effectiveLimit = hourlyLimit || env.DEFAULT_HOURLY_LIMIT;
  const rateCheck = await rateLimiterService.checkAndIncrement(senderEmail, effectiveLimit);

  if (!rateCheck.allowed) {
    const nextDate = new Date(rateCheck.nextWindowEpoch);
    console.warn(
      `[Worker] Rate limit exceeded for sender ${senderEmail} (${rateCheck.currentCount}/${effectiveLimit}). Rescheduling email ${emailId} to ${nextDate.toISOString()}`
    );

    // Update database record to reflect rate-limited deferral
    await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'RATE_LIMITED_RESCHEDULED',
        scheduledAt: nextDate,
      },
    });

    // Sync to Elasticsearch
    elasticsearchService.updateEmailStatus(emailId, 'RATE_LIMITED_RESCHEDULED').catch(() => {});

    // Trigger Slack notification strictly on the first breach within this window
    if (rateCheck.isFirstOverflow) {
      await slackService.sendRateLimitAlert({
        userId: job.data.userId,
        senderEmail,
        limit: effectiveLimit,
        nextWindowTime: nextDate,
      });
    }

    // Losslessly move job into next hour window in BullMQ
    if (token) {
      await job.moveToDelayed(rateCheck.nextWindowEpoch, token);
      throw new DelayedError();
    } else {
      // Fallback if token not passed
      await job.moveToDelayed(rateCheck.nextWindowEpoch);
      throw new DelayedError();
    }
  }

  // 3. Transition status to PROCESSING
  await prisma.email.update({
    where: { id: emailId },
    data: { status: 'PROCESSING' },
  });

  try {
    // 4. Dispatch email via Ethereal SMTP transporter
    const result = await mailerService.sendEmail({
      from: senderEmail,
      to: recipientEmail,
      subject,
      body,
    });

    // 5. Update database record with delivery timestamp and preview URL
    await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        etherealPreviewUrl: result.previewUrl,
        errorMessage: null,
      },
    });

    // Sync to Elasticsearch
    elasticsearchService.updateEmailStatus(emailId, 'SENT', new Date(), result.previewUrl).catch(() => {});

    console.log(`[Worker] Delivered email ${emailId} to ${recipientEmail}`);
    if (result.previewUrl) {
      console.log(`  Ethereal Preview: ${result.previewUrl}`);
    }

    return { previewUrl: result.previewUrl };
  } catch (error: any) {
    console.error(`[Worker] Failed delivering email ${emailId} to ${recipientEmail}:`, error.message);

    await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'FAILED',
        errorMessage: error.message || 'SMTP dispatch error',
      },
    });

    // Sync to Elasticsearch
    elasticsearchService.updateEmailStatus(emailId, 'FAILED', null, null, error.message).catch(() => {});

    throw error;
  }
}

export function startEmailWorker(): Worker<EmailJobData> {
  if (emailWorker) {
    return emailWorker;
  }

  emailWorker = new Worker<EmailJobData>(EMAIL_QUEUE_NAME, processEmailJob, {
    connection: redisConnection,
    concurrency: env.WORKER_CONCURRENCY,
  });

  emailWorker.on('ready', () => {
    console.log(`[Worker] Email worker initialized with concurrency: ${env.WORKER_CONCURRENCY}`);
  });

  emailWorker.on('completed', (job: Job<EmailJobData>) => {
    console.log(`[Worker] Job ${job.id} completed successfully`);
  });

  emailWorker.on('failed', (job: Job<EmailJobData> | undefined, err: Error) => {
    // DelayedError is expected when rescheduling; do not treat as an error
    if (err instanceof DelayedError || err.name === 'DelayedError') {
      return;
    }
    console.error(`[Worker] Job ${job?.id} failed:`, err.message);
  });

  emailWorker.on('error', (err: Error) => {
    console.error('[Worker] Fatal queue worker error:', err);
  });

  return emailWorker;
}

export async function stopEmailWorker(): Promise<void> {
  if (emailWorker) {
    await emailWorker.close();
    emailWorker = null;
    console.log('[Worker] Email worker stopped cleanly');
  }
}
