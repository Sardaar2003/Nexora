import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Group } from '../models/Group.js';
import { Order } from '../models/Order.js';
import { ApiLog } from '../models/ApiLog.js';
import { logger } from '../utils/logger.js';

export async function clearDatabase() {
  try {
    logger.info('🧹 Starting NEXORA Database Cleanup process...');
    await connectDB();

    logger.info('Clearing database collections (Users, Groups, Orders, ApiLogs)...');
    await Promise.all([
      User.deleteMany({}),
      Group.deleteMany({}),
      Order.deleteMany({}),
      ApiLog.deleteMany({}),
    ]);

    logger.info('✨ NEXORA Database successfully cleaned and wiped!');
  } catch (error) {
    logger.error('Failed to clean database:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
  }
}

// Execute if run directly
clearDatabase();
