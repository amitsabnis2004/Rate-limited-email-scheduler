export type EmailStatus =
  | 'SCHEDULED'
  | 'PROCESSING'
  | 'SENT'
  | 'FAILED'
  | 'RATE_LIMITED_RESCHEDULED';

export interface EmailRecord {
  id: string;
  campaignId: string;
  userId: string;
  recipientEmail: string;
  subject: string;
  body: string;
  status: EmailStatus;
  scheduledAt: string;
  sentAt?: string | null;
  etherealPreviewUrl?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignRecord {
  id: string;
  userId: string;
  senderEmail: string;
  subject: string;
  body: string;
  totalEmails: number;
  hourlyLimit: number;
  delayBetweenSendsSec: number;
  startTime: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

export interface SlackIntegrationStatus {
  connected: boolean;
  teamName?: string | null;
  channelName?: string | null;
}

export interface SchedulePayload {
  senderEmail: string;
  subject: string;
  body: string;
  leads: string[];
  startTime?: string;
  delayBetweenSendsSec?: number;
  hourlyLimit?: number;
}
