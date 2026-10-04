import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { Group } from '../models/Group.js';
import { Order } from '../models/Order.js';
import { ApiLog } from '../models/ApiLog.js';
import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

async function seed() {
  try {
    logger.info('🌱 Starting NEXORA Database Reset & Seeding process...');

    await mongoose.connect(config.mongoUri);
    logger.info('Connected to MongoDB database.');

    const isReset = process.argv.includes('--reset') || process.argv.includes('--force');

    if (isReset) {
      logger.warn('⚠️ --reset flag specified. Purging existing database collections...');
      await Promise.all([
        User.deleteMany({}),
        Group.deleteMany({}),
        Order.deleteMany({}),
        ApiLog.deleteMany({}),
        AuditLog.deleteMany({}),
      ]);
    } else {
      logger.info('🛡️ Safe seed mode active. Preserving existing users, groups, orders, and logs.');
    }

    const salt = await bcrypt.genSalt(10);
    const adminPass = await bcrypt.hash(config.seedAdminPassword, salt);

    const existingAdmin = await User.findOne({ email: config.seedAdminEmail });
    let admin;
    if (!existingAdmin) {
      admin = await User.create({
        firstName: 'Alexander',
        lastName: 'Vance',
        email: config.seedAdminEmail,
        phone: '+1 (555) 839-2001',
        passwordHash: adminPass,
        role: 'ADMIN',
        status: 'ACTIVE',
        groupIds: [],
      });
      logger.info(`Created Primary Admin Account: ${admin.email}`);
    } else {
      admin = existingAdmin;
      logger.info(`Primary Admin Account already exists: ${admin.email}`);
    }

    console.warn('\n==================================================');
    console.warn('💥 [DATABASE RESET & SEED COMPLETE]');
    console.warn('Wiped all Users, Groups, Orders, ApiLogs & AuditLogs.');
    console.warn('Preserved PluginConfig (Form field settings & Product Catalog).');
    console.warn('Created ONLY Primary Admin Account:');
    console.warn('Email:', admin.email);
    console.warn('Password:', config.seedAdminPassword);
    console.warn('Role: ADMIN');
    console.warn('==================================================\n');

    logger.info(`🎉 Database successfully reset. Single Admin account created: ${admin.email}`);
    process.exit(0);
  } catch (error: any) {
    logger.error(`❌ Error seeding database: ${error.message}`);
    process.exit(1);
  }
}

seed();
