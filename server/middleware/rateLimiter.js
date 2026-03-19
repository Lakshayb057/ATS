import rateLimit from 'express-rate-limit';
import { rateLimit as redisRateLimit } from 'express-rate-limit/redis';
import { createClient } from 'redis';
import logger from '../utils/logger.js';

const redisClient = createClient({
  url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
  password: process.env.REDIS_PASSWORD || undefined,
});

redisClient.on('error', (err) => {
  logger.error(`Redis error in rate limiter: ${err}`);
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again after 15 minutes',
  standardHeaders: true,
  legacyHeaders: false,
  store: redisRateLimit({
    sendCommand: (...args) => redisClient.sendCommand(args),
  }),
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: 'Too many login attempts, please try again after 15 minutes',
  standardHeaders: true,
  legacyHeaders: false,
  store: redisRateLimit({
    sendCommand: (...args) => redisClient.sendCommand(args),
  }),
});

export { apiLimiter, authLimiter };