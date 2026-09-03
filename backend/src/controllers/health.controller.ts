import { Request, Response } from 'express';
import { prisma } from '../config/db';
import { redisClient } from '../config/redis';
import { elasticsearchClient } from '../config/elasticsearch';

export async function getHealthStatus(req: Request, res: Response): Promise<void> {
  const health: {
    status: string;
    timestamp: string;
    services: {
      postgres: string;
      redis: string;
      elasticsearch: string;
    };
  } = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      postgres: 'unknown',
      redis: 'unknown',
      elasticsearch: 'unknown',
    },
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    health.services.postgres = 'connected';
  } catch (error) {
    health.status = 'degraded';
    health.services.postgres = 'disconnected';
  }

  try {
    const pong = await redisClient.ping();
    health.services.redis = pong === 'PONG' ? 'connected' : 'degraded';
  } catch (error) {
    health.status = 'degraded';
    health.services.redis = 'disconnected';
  }

  try {
    const esPing = await elasticsearchClient.ping();
    health.services.elasticsearch = esPing ? 'connected' : 'degraded';
  } catch (error) {
    health.status = 'degraded';
    health.services.elasticsearch = 'disconnected';
  }

  const statusCode = health.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(health);
}
