import { createClient } from 'redis';

// Get Redis configuration from environment variables
const redisConfig = {
  url: process.env.REDIS_URL || 'rediss://default:AVUoAAIncDI1NWQ0MmU3YTNlN2Q0Yjk3YmIxZDVmMzU5OGM0M2M3YnAyMjE4MDA@subtle-donkey-21800.upstash.io:6379',
  socket: {
    tls: true,
    rejectUnauthorized: false,
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        console.error('Max reconnection attempts reached');
        return new Error('Max reconnection attempts reached');
      }
      // Exponential backoff
      return Math.min(retries * 100, 5000);
    }
  }
};

console.log('Connecting to Redis at:', redisConfig.url);

// Create and export the Redis client
export const redisClient = createClient(redisConfig);

// Event handlers
redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

redisClient.on('connect', () => {
  console.log('Redis client connecting to Upstash...');
});

redisClient.on('ready', () => {
  console.log('✅ Redis client connected to Upstash');
});

redisClient.on('reconnecting', () => {
  console.log('Reconnecting to Redis...');
});

// Connect to Redis
export const connectRedis = async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    return redisClient;
  } catch (error) {
    console.error('Failed to connect to Redis:', error.message);
    throw error;
  }
};

export default redisClient;
