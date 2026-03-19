import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables from .env file in the server root
dotenv.config({ path: path.join(process.cwd(), 'config/config.env') });

import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { redisClient, connectRedis } from './config/redis.js';
import xss from 'xss-clean';
import hpp from 'hpp';
import rateLimit from 'express-rate-limit';
import net from 'net';
import { promisify } from 'util';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import { resumeUpload, candidateUpload } from './config/upload.js';

// Import Swagger documentation
import swaggerSpec from './docs/swagger.js';

// Import routes
import candidatesRouter from './routes/candidates.js';
import sequencesRouter from './routes/sequences.js';
import authRouter from './routes/auth.js';
import tasksRouter from './routes/tasks.js';
import usersRouter from './routes/users.js';
import resumeRouter from './routes/resume.js';
import parseResumeRouter from './routes/parseResume.js';

// Import error handling
import AppError from './utils/appError.js';
import globalErrorHandler from './middleware/error.js';

// Initialize Redis connection if enabled
if (process.env.ENABLE_REDIS === 'true') {
  try {
    console.log('Attempting to connect to Redis...');
    await connectRedis();
    // Test the Redis connection
    try {
      await redisClient.set('connection_test', 'success');
      console.log('✅ Redis connection test successful');
    } catch (testError) {
      console.error('❌ Redis connection test failed:', testError);
    }
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error.message);
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
    console.warn('⚠️ Redis connection failed but continuing in development mode');
  }
} else {
  console.log('ℹ️  Redis is disabled. Set ENABLE_REDIS=true to enable.');
}

// Create Express app
const app = express();

// Trust proxy (important if you're behind a proxy like Nginx or Heroku)
app.set('trust proxy', parseInt(process.env.TRUST_PROXY) || 1); // 1 means trust first proxy

// Security HTTP headers
app.use(helmet());

// Development logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Enable CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

// Handle preflight requests
app.options('*', cors());

// Body parser, reading data from body into req.body
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Data sanitization against NoSQL query injection and XSS
app.use(mongoSanitize());
app.use(xss());

// Prevent parameter pollution with whitelist
app.use(hpp({
  whitelist: [
    'duration', 'ratingsQuantity', 'ratingsAverage', 'maxGroupSize', 'difficulty', 'price'
  ]
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000, // 15 minutes
  max: process.env.RATE_LIMIT_MAX || 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  trustProxy: process.env.NODE_ENV === 'production' // Only trust proxy in production
});

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(process.cwd(), 'uploads');
import('fs').then(fs => {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Limit requests from same API
app.use('/api', limiter);

// Serving static files
app.use(express.static(path.join(__dirname, 'public')));

// Favicon handler
app.get('/favicon.ico', (req, res) => {
  // Return a blank 204 No Content response
  res.status(204).end();
});

// Test middleware
app.use((req, res, next) => {
  req.requestTime = new Date().toISOString();
  next();
});

// MongoDB Connection
console.log('Attempting to connect to MongoDB...');

const connectDB = async () => {
  try {
    console.log('Connecting to MongoDB...');
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 30000,
      maxPoolSize: 10
    });
    
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    return true;
  } catch (err) {
    console.error('❌ MongoDB Connection Error:', err.message);
    // Return false to indicate connection failure
    return false;
  }
};

// Test Redis route
app.get('/test-redis', async (req, res) => {
  try {
    await redis.set('hello', 'world');
    const value = await redis.get('hello');
    res.json({ redis_value: value });
  } catch (error) {
    console.error('Redis test error:', error);
    res.status(500).json({ error: 'Redis test failed', details: error.message });
  }
});

// API Documentation
app.use('/api-docs', 
  swaggerUi.serve, 
  swaggerUi.setup(swaggerSpec, { explorer: true })
);

// Mount routers
app.use('/api/v1/candidates', candidatesRouter);
app.use('/api/v1/sequences', sequencesRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/tasks', tasksRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/resume', resumeRouter);
app.use('/api/v1/parse-resume', parseResumeRouter);

// Health check endpoint
app.get('/health', async (req, res) => {
  const healthCheck = {
    status: 'success',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    redis: 'disabled',
    redisError: null
  };

  // Check Redis status if enabled
  if (process.env.ENABLE_REDIS === 'true') {
    try {
      if (redisClient && redisClient.isOpen) {
        await redisClient.ping();
        healthCheck.redis = 'connected';
      } else {
        healthCheck.redis = 'disconnected';
        healthCheck.redisError = 'Redis client is not connected';
        // Attempt to reconnect if not in production
        if (process.env.NODE_ENV !== 'production') {
          try {
            await connectRedis();
            healthCheck.redis = 'reconnected';
            healthCheck.message = 'Server is running (Redis reconnected)';
          } catch (reconnectError) {
            healthCheck.redis = 'error';
            healthCheck.redisError = `Connection failed: ${reconnectError.message}`;
          }
        }
      }
    } catch (error) {
      healthCheck.redis = 'error';
      healthCheck.redisError = error.message;
      healthCheck.status = 'degraded';
      healthCheck.message = 'Server is running with degraded performance (Redis error)';
    }
  }

  // If Redis is in error state but not critical, don't fail the health check
  const statusCode = (healthCheck.redis === 'error' && process.env.NODE_ENV === 'production') ? 503 : 200;
  res.status(statusCode).json(healthCheck);
});

// Basic route
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'ATS Backend Server Running',
    version: '1.0.0',
    documentation: '/api-docs',
    timestamp: new Date().toISOString()
  });
});

// Handle 404 - Route not found
app.all('*', (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Global error handling middleware
app.use(globalErrorHandler);

/**
 * Find an available port starting from the specified port
 * @param {number} startPort - The port to start checking from
 * @returns {Promise<number>} - The first available port
 */
const findAvailablePort = async (startPort) => {
  const server = net.createServer();
  
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          tryPort(port + 1);
        } else {
          reject(err);
        }
      });
      
      server.once('listening', () => {
        server.close(() => {
          resolve(port);
        });
      });
      
      server.listen(port);
    };
    
    tryPort(startPort);
  });
};

/**
 * Start the Express server
 * @returns {Promise<void>}
 */
const startServer = async () => {
  try {
    console.log('Starting server...');
    
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    const dbConnected = await connectDB();
    if (!dbConnected) {
      throw new Error('❌ Failed to connect to MongoDB. Please check your MONGODB_URI in config.env');
    }

    // Start the Express server
    const port = await findAvailablePort(process.env.PORT || 5000);
    const server = app.listen(port, () => {
      console.log(`✅ Server running in ${process.env.NODE_ENV || 'development'} mode on port ${port}`);
      console.log(`📚 API documentation available at http://localhost:${port}/api-docs`);
      console.log(`🌐 Health check at http://localhost:${port}/health`);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (err) => {
      console.error('\n❌ UNHANDLED REJECTION! Shutting down...');
      console.error('Error:', err.name, err.message);
      console.error('Stack:', err.stack);
      if (server) {
        server.close(() => {
          process.exit(1);
        });
      } else {
        process.exit(1);
      }
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (err) => {
      console.error('\n❌ UNCAUGHT EXCEPTION! Shutting down...');
      console.error('Error:', err.name, err.message);
      console.error('Stack:', err.stack);
      if (server) {
        server.close(() => {
          process.exit(1);
        });
      } else {
        process.exit(1);
      }
    });

    // Handle termination signals
    ['SIGTERM', 'SIGINT'].forEach(signal => {
      process.on(signal, () => {
        console.log(`\n${signal} received. Shutting down gracefully...`);
        server.close(() => {
          console.log('💤 Server terminated');
          process.exit(0);
        });
      });
    });

    return server;
  } catch (err) {
    console.error('\n❌ Fatal error during server startup:');
    console.error('Error:', err.message);
    if (err.stack) {
      console.error('Stack:', err.stack.split('\n').slice(0, 3).join('\n'));
    }
    console.error('\n💡 Tip: Make sure your MongoDB server is running and the MONGODB_URI in config.env is correct');
    process.exit(1);
  }
};

// Export Redis client
export { redisClient };

// Start the application
startServer().catch(err => {
  console.error('Fatal error during application startup:', err);
  process.exit(1);
});
