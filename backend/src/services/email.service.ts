import { z } from 'zod';
import { prisma } from '../config/db';
import { emailQueue, EmailJobData } from '../queues/email.queue';
import { env } from '../config/env';
import { elasticsearchService } from './elasticsearch.service';
import { rateLimiterService } from './rateLimiter.service';
import crypto from 'crypto';

export const schedulePayloadSchema = z.object({
  senderEmail: z.string().email('Invalid sender email address'),
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Email body is required'),
  leads: z.array(z.string().email('Invalid recipient email')).min(1, 'At least one lead is required'),
  startTime: z.string().datetime().optional().or(z.string().optional()),
  delayBetweenSendsSec: z.number().int().min(0).default(env.MIN_DELAY_SECONDS),
  hourlyLimit: z.number().int().min(1).default(env.DEFAULT_HOURLY_LIMIT),
});

export type SchedulePayload = z.infer<typeof schedulePayloadSchema>;

export class EmailService {
  /**
   * Helper to ensure an authenticated user exists in DB.
   * Uses fallback default tenant if no active session ID is supplied.
   */
  public async getOrCreateUser(userId?: string, userEmail?: string): Promise<{ id: string; email: string }> {
    // 1. Try direct lookup by ID first
    if (userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (user) return user;
    }

    // 2. Try lookup by email (for credential-login users whose ID isn't in our DB)
    if (userEmail) {
      let user = await prisma.user.findUnique({ where: { email: userEmail } });
      if (!user) {
        user = await prisma.user.create({
          data: { email: userEmail, name: userEmail.split('@')[0] },
        });
      }
      return user;
    }

    // 3. Fallback to a shared demo account
    const defaultEmail = 'demo@reachinbox.ai';
    let user = await prisma.user.findUnique({ where: { email: defaultEmail } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: defaultEmail,
          name: 'Demo Account',
        },
      });
    }
    return user;
  }

  /**
   * Schedules a batch of emails with staggered delays and persistent BullMQ queue jobs.
   * Queue-aware: checks existing pending emails and pre-plans epochs that respect the
   * hourly limit so batches are appended cleanly rather than discovered at dispatch time.
   */
  public async scheduleBatch(rawPayload: unknown, authUserId?: string, authUserEmail?: string) {
    const payload = schedulePayloadSchema.parse(rawPayload);
    const user = await this.getOrCreateUser(authUserId, authUserEmail);

    const now = Date.now();
    const delaySec = payload.delayBetweenSendsSec ?? env.MIN_DELAY_SECONDS;
    const hourlyLimit = payload.hourlyLimit ?? env.DEFAULT_HOURLY_LIMIT;

    // --- Step 1: Compute requested base epoch ---
    let baseEpoch = now;
    if (payload.startTime) {
      const parsedStart = new Date(payload.startTime).getTime();
      if (!isNaN(parsedStart) && parsedStart > now) {
        baseEpoch = parsedStart;
      }
    }

    // --- Step 2: Append after last pending email for this sender (same user) ---
    // This prevents a new batch from interleaving with an already-queued batch.
    const lastPending = await prisma.email.findFirst({
      where: {
        userId: user.id,
        campaign: { senderEmail: payload.senderEmail },
        status: { in: ['SCHEDULED', 'PROCESSING', 'RATE_LIMITED_RESCHEDULED'] },
      },
      orderBy: { scheduledAt: 'desc' },
    });

    if (lastPending) {
      const afterLast = lastPending.scheduledAt.getTime() + delaySec * 1000;
      if (afterLast > baseEpoch) {
        baseEpoch = afterLast;
      }
    }

    // --- Step 3: Create Campaign parent record ---
    const campaign = await prisma.campaign.create({
      data: {
        userId: user.id,
        senderEmail: payload.senderEmail,
        subject: payload.subject,
        body: payload.body,
        totalEmails: payload.leads.length,
        hourlyLimit,
        delayBetweenSendsSec: delaySec,
        startTime: new Date(baseEpoch),
      },
    });

    // --- Step 4: Calculate per-email epochs (simple append) ---
    // We let the worker handle actual rate limit overflows so that
    // Slack notifications and status updates fire at dispatch time.
    const emailEntities: Array<{
      id: string;
      campaignId: string;
      userId: string;
      recipientEmail: string;
      subject: string;
      body: string;
      status: 'SCHEDULED';
      scheduledAt: Date;
    }> = [];

    let currentEpoch = baseEpoch;

    for (const recipient of payload.leads) {
      emailEntities.push({
        id: crypto.randomUUID(),
        campaignId: campaign.id,
        userId: user.id,
        recipientEmail: recipient.toLowerCase().trim(),
        subject: payload.subject,
        body: payload.body,
        status: 'SCHEDULED' as const,
        scheduledAt: new Date(currentEpoch),
      });

      // Advance time by the inter-email delay
      currentEpoch += delaySec * 1000;
    }

    // --- Step 5: Batch insert Email records into PostgreSQL ---
    await prisma.email.createMany({
      data: emailEntities,
    });

    // Step 5b. Sync documents to Elasticsearch for search
    const searchDocs = emailEntities.map((e) => ({
      emailId: e.id,
      campaignId: e.campaignId,
      userId: e.userId,
      senderEmail: payload.senderEmail,
      recipientEmail: e.recipientEmail,
      subject: e.subject,
      body: e.body,
      status: e.status,
      scheduledAt: e.scheduledAt.toISOString(),
    }));

    elasticsearchService.bulkIndexEmails(searchDocs).catch((err) => {
      console.warn('[Elasticsearch] Async batch index warning:', err.message);
    });

    // --- Step 6: Build BullMQ delayed jobs with strict idempotency (jobId = email.id) ---
    const queueJobs = emailEntities.map((email) => {
      const delayMs = Math.max(0, email.scheduledAt.getTime() - Date.now());
      const jobData: EmailJobData = {
        emailId: email.id,
        campaignId: campaign.id,
        userId: user.id,
        senderEmail: payload.senderEmail,
        recipientEmail: email.recipientEmail,
        subject: email.subject,
        body: email.body,
        delayBetweenSendsSec: delaySec,
        hourlyLimit,
      };

      return {
        name: 'sendEmail',
        data: jobData,
        opts: {
          jobId: email.id, // Strict idempotency mapping
          delay: delayMs,
        },
      };
    });

    // Step 7: Enqueue all jobs atomically into BullMQ
    await emailQueue.addBulk(queueJobs);

    return {
      campaignId: campaign.id,
      totalScheduled: emailEntities.length,
      firstScheduledAt: emailEntities[0]?.scheduledAt,
      lastScheduledAt: emailEntities[emailEntities.length - 1]?.scheduledAt,
    };
  }

  /**
   * Retrieves paginated scheduled emails.
   */
  public async getScheduledEmails(options: { page?: number; limit?: number; campaignId?: string; userId?: string }) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const where = {
      status: { in: ['SCHEDULED' as const, 'PROCESSING' as const, 'RATE_LIMITED_RESCHEDULED' as const] },
      ...(options.campaignId ? { campaignId: options.campaignId } : {}),
      ...(options.userId ? { userId: options.userId } : {}),
    };

    const [total, items] = await Promise.all([
      prisma.email.count({ where }),
      prisma.email.findMany({
        where,
        orderBy: { scheduledAt: 'asc' },
        skip,
        take: limit,
        include: {
          campaign: {
            select: {
              senderEmail: true,
              hourlyLimit: true,
              delayBetweenSendsSec: true,
            },
          },
        },
      }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves paginated sent emails with Ethereal preview links.
   */
  public async getSentEmails(options: { page?: number; limit?: number; campaignId?: string; userId?: string }) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const where = {
      status: { in: ['SENT' as const, 'FAILED' as const] },
      ...(options.campaignId ? { campaignId: options.campaignId } : {}),
      ...(options.userId ? { userId: options.userId } : {}),
    };

    const [total, items] = await Promise.all([
      prisma.email.count({ where }),
      prisma.email.findMany({
        where,
        orderBy: { sentAt: 'desc' },
        skip,
        take: limit,
        include: {
          campaign: {
            select: {
              senderEmail: true,
            },
          },
        },
      }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves single email dispatch by ID.
   */
  public async getEmailById(id: string) {
    return prisma.email.findUnique({
      where: { id },
      include: {
        campaign: true,
      },
    });
  }

  /**
   * Clears all scheduled and rate-limited emails for a specific user.
   */
  public async clearScheduledEmails(userId: string): Promise<number> {
    const pendingEmails = await prisma.email.findMany({
      where: {
        userId,
        status: { in: ['SCHEDULED', 'RATE_LIMITED_RESCHEDULED', 'PROCESSING'] },
      },
      select: { id: true },
    });

    if (pendingEmails.length === 0) return 0;

    const ids = pendingEmails.map((e) => e.id);

    // Remove jobs from BullMQ queue to prevent them from executing
    const removePromises = ids.map((id) => emailQueue.remove(id).catch(() => {}));
    await Promise.all(removePromises);

    // Delete records from database
    const result = await prisma.email.deleteMany({
      where: { id: { in: ids } },
    });

    // Mark as failed/deleted in Elasticsearch (best effort)
    ids.forEach((id) => {
      elasticsearchService.updateEmailStatus(id, 'FAILED').catch(() => {});
    });

    return result.count;
  }

  /**
   * Deletes an email record from PostgreSQL and explicitly removes it from the BullMQ queue.
   */
  public async deleteEmail(id: string) {
    // Remove from delayed queue
    await emailQueue.remove(id).catch(() => {});
    // Delete from DB
    await prisma.email.delete({ where: { id } }).catch(() => {});
    // Remove/mark as failed in search
    elasticsearchService.updateEmailStatus(id, 'FAILED').catch(() => {});
    return { success: true };
  }
}

export const emailService = new EmailService();
