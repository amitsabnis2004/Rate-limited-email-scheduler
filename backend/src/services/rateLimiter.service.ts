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
   * Generates a Redis key partitioned by sender address and LOCAL hour window.
   * Format: ratelimit:{senderEmail}:{YYYY-MM-DD-HH}
   */
  public getHourWindowKey(senderEmail: string, date: Date = new Date()): string {
    const cleanSender = senderEmail.toLowerCase().trim();
    const tz = process.env.TIMEZONE || 'Asia/Kolkata';
    
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false
    }).formatToParts(date);

    let y, m, d, h;
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      if (p.type === 'month') m = p.value;
      if (p.type === 'day') d = p.value;
      if (p.type === 'hour') h = p.value;
    }
    
    // h can sometimes be "24" depending on Node versions for midnight, replace with 00
    const cleanHour = h === '24' ? '00' : h;
    const hourBucket = `${y}-${m}-${d}T${cleanHour}`;
    return `ratelimit:${cleanSender}:${hourBucket}`;
  }

  /**
   * Calculates the Unix epoch timestamp for the start of the next LOCAL hour window,
   * plus a 10-second safety buffer and jitter to avoid boundary race conditions.
   */
  public getNextHourWindowEpoch(date: Date = new Date()): number {
    const tz = process.env.TIMEZONE || 'Asia/Kolkata';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      minute: 'numeric',
      second: 'numeric',
    }).formatToParts(date);
    
    let localMinute = 0;
    let localSecond = 0;
    for (const p of parts) {
      if (p.type === 'minute') localMinute = parseInt(p.value, 10);
      if (p.type === 'second') localSecond = parseInt(p.value, 10);
    }
    
    // Calculate exact milliseconds until the top of the LOCAL hour (minute 0, second 0)
    const msUntilNextHour = ((59 - localMinute) * 60 + (60 - localSecond)) * 1000;
    return date.getTime() + msUntilNextHour + 10000; // + 10 seconds buffer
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
