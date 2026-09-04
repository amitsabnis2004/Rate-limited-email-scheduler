import { Request, Response, NextFunction } from 'express';
import { emailService } from '../services/email.service';
import { elasticsearchService } from '../services/elasticsearch.service';
import { ZodError } from 'zod';

export async function scheduleEmails(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await emailService.scheduleBatch(req.body);
    res.status(201).json({
      success: true,
      message: `Successfully scheduled batch of ${result.totalScheduled} emails`,
      data: result,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      });
      return;
    }
    next(error);
  }
}

export async function getScheduledEmails(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const campaignId = req.query.campaignId as string | undefined;
    const userId = req.query.userId as string | undefined;

    const result = await emailService.getScheduledEmails({ page, limit, campaignId, userId });
    res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSentEmails(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const campaignId = req.query.campaignId as string | undefined;
    const userId = req.query.userId as string | undefined;

    const result = await emailService.getSentEmails({ page, limit, campaignId, userId });
    res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function searchEmails(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = (req.query.q as string) || '';
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const userId = req.query.userId as string | undefined;

    const result = await elasticsearchService.searchEmails(q, { page, limit, userId });
    // Map emailId -> id so frontend EmailListItem receives the correct field name
    const items = result.items.map((doc: any) => ({
      ...doc,
      id: doc.id ?? doc.emailId,
    }));
    res.status(200).json({
      success: true,
      data: items,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getEmailDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const email = await emailService.getEmailById(id);

    if (!email) {
      res.status(404).json({
        success: false,
        error: 'Email record not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: email,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    await emailService.deleteEmail(id);
    res.status(200).json({
      success: true,
      message: 'Email deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}
