import { createClient } from 'redis';
import { promisify } from 'util';
import logger from '../utils/logger.js';

class CacheService {
  constructor() {
    this.client = createClient({
      url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
      password: process.env.REDIS_PASSWORD || undefined,
    });

    this.client.on('error', (err) => {
      logger.error(`Redis error: ${err}`);
    });

    this.client.connect().catch((err) => {
      logger.error(`Redis connection error: ${err}`);
    });

    // Promisify Redis methods
    this.getAsync = promisify(this.client.get).bind(this.client);
    this.setAsync = promisify(this.client.set).bind(this.client);
    this.delAsync = promisify(this.client.del).bind(this.client);
    this.flushAllAsync = promisify(this.client.flushAll).bind(this.client);
  }

  async set(key, value, expiration = 3600) {
    try {
      await this.client.set(key, JSON.stringify(value), {
        EX: expiration,
        NX: true,
      });
    } catch (err) {
      logger.error(`Cache set error: ${err}`);
    }
  }

  async get(key) {
    try {
      const data = await this.client.get(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      logger.error(`Cache get error: ${err}`);
      return null;
    }
  }

  async delete(key) {
    try {
      await this.client.del(key);
    } catch (err) {
      logger.error(`Cache delete error: ${err}`);
    }
  }

  async clearAll() {
    try {
      await this.client.flushAll();
    } catch (err) {
      logger.error(`Cache clear error: ${err}`);
    }
  }

  async cacheResponse(key, data, expiration = 3600) {
    await this.set(key, data, expiration);
  }

  async getCachedResponse(key) {
    return await this.get(key);
  }
}

export default new CacheService();