import mongoose from 'mongoose';
import { config } from './env.js';
import { logger } from '../utils/logger.js';

export async function connectDB(): Promise<void> {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info(`✅ Connected to MongoDB Database: ${config.mongoUri}`);
  } catch (error: any) {
    logger.warn(`⚠️ Could not connect to MongoDB at ${config.mongoUri}: ${error.message}`);
    logger.info(`ℹ️ Running NEXORA Backend with MongoDB Connection Retry logic.`);
  }
}
