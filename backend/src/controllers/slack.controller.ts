import { Request, Response, NextFunction } from 'express';
import { slackService } from '../services/slack.service';
import { emailService } from '../services/email.service';
import { env } from '../config/env';

export async function getSlackAuthUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await emailService.getOrCreateUser(
      req.query.userId as string | undefined,
      req.query.userEmail as string | undefined,
    );
    const url = slackService.getAuthorizationUrl(user.id);
    if (!url) {
      res.status(400).json({
        success: false,
        error: 'Slack is not configured. Please add SLACK_CLIENT_ID, SLACK_CLIENT_SECRET, and SLACK_REDIRECT_URI to the backend environment.',
      });
      return;
    }
    res.status(200).json({ success: true, url });
  } catch (error) {
    next(error);
  }
}

export async function handleSlackCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const code = req.query.code as string;
    const state = req.query.state as string;

    if (!code) {
      res.status(400).json({ success: false, error: 'Missing OAuth code from Slack' });
      return;
    }

    const user = await emailService.getOrCreateUser(state);
    await slackService.handleOAuthCallback(code, user.id);

    // Redirect to frontend dashboard with success query param
    res.redirect(`${env.FRONTEND_URL}?slack=connected`);
  } catch (error: any) {
    console.error('[Slack Controller] Callback error:', error.message);
    res.redirect(`${env.FRONTEND_URL}?slack=error&message=${encodeURIComponent(error.message)}`);
  }
}

export async function getSlackStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await emailService.getOrCreateUser(
      req.query.userId as string | undefined,
      req.query.userEmail as string | undefined,
    );
    const status = await slackService.getConnectionStatus(user.id);
    res.status(200).json({ success: true, data: status });
  } catch (error) {
    next(error);
  }
}

export async function disconnectSlack(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await emailService.getOrCreateUser(
      req.body.userId as string | undefined,
      req.body.userEmail as string | undefined,
    );
    await slackService.disconnect(user.id);
    res.status(200).json({ success: true, message: 'Slack integration disconnected' });
  } catch (error) {
    next(error);
  }
}

export async function mockConnectSlack(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await emailService.getOrCreateUser(req.query.userId as string | undefined);
    await slackService.setMockIntegration(user.id, '#outbox-alerts');
    res.redirect(`${env.FRONTEND_URL}?slack=connected`);
  } catch (error) {
    next(error);
  }
}
