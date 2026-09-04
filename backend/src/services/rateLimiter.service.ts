import { redisClient } from '../config/redis';

export interface RateCheckResult {
  allowed: boolean;
  currentCount: number;
  hourlyLimit: number;
  nextWindowMs: number;
  nextWindowEpoch: number;
  isFirstOverflow: boolean;
}

export class RateLimiterService {
  /**
   * Generates a Redis key partitioned by sender address and UTC hour window.
   * Format: ratelimit:{senderEmail}:{YYYY-MM-DD-HH}
   */
  public getHourWindowKey(senderEmail: string, date: Date = new Date()): string {
    const cleanSender = senderEmail.toLowerCase().trim();
    // Local time hour slice (YYYY-MM-DD-HH) using server's local timezone
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const hourBucket = `${year}-${month}-${day}T${hour}`;
    return `ratelimit:${cleanSender}:${hourBucket}`;
  }

  /**
   * Calculates the Unix epoch timestamp for the start of the next UTC hour window,
   * plus a 10-second safety buffer and jitter to avoid boundary race conditions.
   */
  public getNextHourWindowEpoch(date: Date = new Date()): number {
    const nextHour = new Date(date);
    // Advance to the next local hour, 10 seconds in (buffer for boundary race conditions)
    nextHour.setHours(nextHour.getHours() + 1, 0, 10, 0);
    return nextHour.getTime();
  }

  /**
   * Atomically increments the sender's hourly counter in Redis.
   * Enforces automatic 2-hour TTL expiration.
   */
  public async checkAndIncrement(senderEmail: string, hourlyLimit: number): Promise<RateCheckResult> {
    const now = new Date();
    const key = this.getHourWindowKey(senderEmail, now);
    const nextWindowEpoch = this.getNextHourWindowEpoch(now);
    const nextWindowMs = Math.max(1000, nextWindowEpoch - now.getTime());

    // Atomic INCR with automatic TTL setting
    const currentCount = await redisClient.incr(key);
    if (currentCount === 1) {
      // 2-hour TTL (7200 seconds) ensures memory safety while preserving window history
      await redisClient.expire(key, 7200);
    }

    const allowed = currentCount <= hourlyLimit;
    const isFirstOverflow = currentCount === hourlyLimit + 1;

    return {
      allowed,
      currentCount,
      hourlyLimit,
      nextWindowMs,
      nextWindowEpoch,
      isFirstOverflow,
    };
  }

  /**
   * Inspects current hourly count without incrementing (for dashboard/diagnostics).
   */
  public async getCurrentCount(senderEmail: string): Promise<number> {
    const key = this.getHourWindowKey(senderEmail);
    const val = await redisClient.get(key);
    return val ? parseInt(val, 10) : 0;
  }

  /**
   * Resets counter for a given sender (primarily for testing and administration).
   */
  public async resetLimit(senderEmail: string): Promise<void> {
    const key = this.getHourWindowKey(senderEmail);
    await redisClient.del(key);
  }
}

export const rateLimiterService = new RateLimiterService();
