import { prisma } from '../config/db';
import { redisClient } from '../config/redis';
import { env } from '../config/env';

export interface SlackAlertOptions {
  userId?: string;
  senderEmail: string;
  limit: number;
  nextWindowTime: Date;
}

export class SlackService {
  /**
   * Retrieves recorded alert events from distributed Redis store.
   */
  public async getAlertEvents(): Promise<Array<SlackAlertOptions & { timestamp: string }>> {
    const items = await redisClient.lrange('slack:alerts:log', 0, -1);
    return items.map((i) => JSON.parse(i));
  }

  /**
   * Clears recorded alert events.
   */
  public async clearAlertEvents(): Promise<void> {
    await redisClient.del('slack:alerts:log');
  }

  /**
   * Generates the Slack OAuth 2.0 authorization URL.
   */
  public getAuthorizationUrl(userId: string): string | null {
    if (!env.SLACK_CLIENT_ID || !env.SLACK_REDIRECT_URI) {
      return null;
    }

    const rootUrl = 'https://slack.com/oauth/v2/authorize';
    const params = new URLSearchParams({
      client_id: env.SLACK_CLIENT_ID,
      scope: 'incoming-webhook,chat:write',
      redirect_uri: env.SLACK_REDIRECT_URI,
      state: userId,
    });

    return `${rootUrl}?${params.toString()}`;
  }

  /**
   * Exchanges authorization code for access token and webhook URL.
   */
  public async handleOAuthCallback(code: string, stateUserId: string) {
    if (!env.SLACK_CLIENT_ID || !env.SLACK_CLIENT_SECRET || !env.SLACK_REDIRECT_URI) {
      throw new Error('Slack OAuth credentials not configured in backend environment');
    }

    const bodyParams = new URLSearchParams({
      client_id: env.SLACK_CLIENT_ID,
      client_secret: env.SLACK_CLIENT_SECRET,
      code,
      redirect_uri: env.SLACK_REDIRECT_URI,
    });

    const res = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: bodyParams.toString(),
    });

    const data = (await res.json()) as any;
    if (!data.ok) {
      throw new Error(`Slack OAuth error: ${data.error || 'Token exchange failed'}`);
    }

    // Upsert integration into PostgreSQL
    const integration = await prisma.slackIntegration.upsert({
      where: { userId: stateUserId },
      create: {
        userId: stateUserId,
        accessToken: data.access_token,
        teamId: data.team?.id,
        teamName: data.team?.name,
        channelId: data.incoming_webhook?.channel_id,
        channelName: data.incoming_webhook?.channel,
        webhookUrl: data.incoming_webhook?.url,
      },
      update: {
        accessToken: data.access_token,
        teamId: data.team?.id,
        teamName: data.team?.name,
        channelId: data.incoming_webhook?.channel_id,
        channelName: data.incoming_webhook?.channel,
        webhookUrl: data.incoming_webhook?.url,
      },
    });

    return integration;
  }

  /**
   * Mock connect helper for seamless testing without external Slack app credentials.
   */
  public async setMockIntegration(userId: string, channelName: string = '#email-alerts') {
    return prisma.slackIntegration.upsert({
      where: { userId },
      create: {
        userId,
        accessToken: 'xoxb-mock-token-for-testing',
        teamId: 'T_MOCK_WORKSPACE',
        teamName: 'ReachInbox Workspace',
        channelId: 'C_MOCK_CHANNEL',
        channelName,
        webhookUrl: 'https://hooks.slack.com/services/mock/webhook/endpoint',
      },
      update: {
        channelName,
        webhookUrl: 'https://hooks.slack.com/services/mock/webhook/endpoint',
      },
    });
  }

  /**
   * Retrieves connection status for a given tenant user.
   */
  public async getConnectionStatus(userId?: string) {
    if (!userId) {
      return { connected: false };
    }

    const integration = await prisma.slackIntegration.findUnique({
      where: { userId },
    });

    if (!integration) {
      return { connected: false };
    }

    return {
      connected: true,
      teamName: integration.teamName,
      channelName: integration.channelName,
    };
  }

  /**
   * Disconnects and removes integration.
   */
  public async disconnect(userId: string) {
    await prisma.slackIntegration.deleteMany({
      where: { userId },
    });
    return { success: true };
  }

  /**
   * Dispatches a formatted Slack notification alert upon hourly rate limit exhaustion.
   */
  public async sendRateLimitAlert(options: SlackAlertOptions): Promise<void> {
    await redisClient.rpush(
      'slack:alerts:log',
      JSON.stringify({
        ...options,
        nextWindowTime: options.nextWindowTime.toISOString(),
        timestamp: new Date().toISOString(),
      })
    );

    let webhookUrl: string | null = null;
    let channelName = '#general';

    if (options.userId) {
      const integration = await prisma.slackIntegration.findUnique({
        where: { userId: options.userId },
      });
      if (integration?.webhookUrl) {
        webhookUrl = integration.webhookUrl;
        channelName = integration.channelName || '#general';
      }
    }

    const formattedDate = options.nextWindowTime.toLocaleString('en-US', {
      timeZone: process.env.TIMEZONE || 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'long',
    });

    const slackPayload = {
      text: `[Rate Limit Warning] Sender ${options.senderEmail} reached hourly limit of ${options.limit} emails`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: ' Hourly Rate Limit Exceeded',
            emoji: true,
          },
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Sender Address:*\n\`${options.senderEmail}\``,
            },
            {
              type: 'mrkdwn',
              text: `*Hourly Quota:*\n${options.limit} emails/hour`,
            },
            {
              type: 'mrkdwn',
              text: `*Status:*\nQuota saturated. Jobs deferred.`,
            },
            {
              type: 'mrkdwn',
              text: `*Next Sending Window:*\n${formattedDate}`,
            },
          ],
        },
        {
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: 'All remaining emails are safely preserved in BullMQ and will resume dispatching automatically in the next hour window.',
            },
          ],
        },
      ],
    };

    // If live Slack webhook is configured and not a mock endpoint, deliver via HTTP
    if (webhookUrl && !webhookUrl.includes('mock/webhook')) {
      try {
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(slackPayload),
        });
        console.log(`[Slack] Live alert dispatched to ${channelName} for sender ${options.senderEmail}`);
        return;
      } catch (err: any) {
        console.error('[Slack] Failed delivering live webhook:', err.message);
      }
    }

    // Otherwise log formatted alert payload to server console
    console.log(`=======================================================`);
    console.log(`[Slack Alert] Rate Limit Saturated for ${options.senderEmail}`);
    console.log(`  Hourly Limit: ${options.limit} emails/hour`);
    console.log(`  Target Channel: ${channelName}`);
    console.log(`  Deferred To:    ${formattedDate}`);
    console.log(`=======================================================`);
  }
}

export const slackService = new SlackService();
