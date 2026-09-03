import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/config/db';
import { redisClient, redisConnection } from '../src/config/redis';
import { elasticsearchClient } from '../src/config/elasticsearch';

describe('Health Diagnostic API', () => {
  afterAll(async () => {
    await prisma.$disconnect();
    await redisClient.quit();
    await redisConnection.quit();
    await elasticsearchClient.close();
  });

  it('GET /api/health should report connected status for all infrastructure services', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('status', 'ok');
    expect(response.body).toHaveProperty('timestamp');
    expect(response.body.services).toEqual({
      postgres: 'connected',
      redis: 'connected',
      elasticsearch: 'connected',
    });
  });
});
