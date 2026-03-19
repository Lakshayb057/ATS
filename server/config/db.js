import mongoose from 'mongoose';
import logger from '../utils/logger.js';

const connectDB = async () => {
  try {
    const DB = process.env.MONGODB_URI.replace(
      '<PASSWORD>',
      encodeURIComponent(process.env.DB_PASSWORD)
    ).replace(
      '<DB_USER>',
      encodeURIComponent(process.env.DB_USER)
    ).replace(
      '<DB_HOST>',
      process.env.DB_HOST
    ).replace(
      '<DB_NAME>',
      process.env.DB_NAME
    );

    const conn = await mongoose.connect(DB, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 30000,
      maxPoolSize: 10,
    });
    
    logger.info(`✅ MongoDB Connected: ${conn.connection.host}`);
    
    // Connection events
    mongoose.connection.on('connected', () => {
      logger.info('MongoDB connected successfully');
    });

    mongoose.connection.on('error', (err) => {
      logger.error(`MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      logger.info('MongoDB connection closed through app termination');
      process.exit(0);
    });

    return true;
  } catch (err) {
    logger.error(`❌ MongoDB Connection Error: ${err.message}`);
    
    // Graceful shutdown on unhandled promise rejections
    process.on('unhandledRejection', (err) => {
      logger.error('UNHANDLED REJECTION! 💥 Shutting down...');
      logger.error(err.name, err.message);
      process.exit(1);
    });

    process.exit(1);
  }
};

export default connectDB;
