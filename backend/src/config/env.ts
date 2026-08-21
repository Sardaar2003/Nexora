import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/nexora_portal',
  jwtSecret: process.env.JWT_SECRET || 'nexora_super_secret_jwt_key_2026_enterprise',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  importSaleApiToken: process.env.IMPORT_SALE_API_TOKEN || 'sample_token_nexora_boilfrog',
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@nexora.com',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@123456',
  seedManagerEmail: process.env.SEED_MANAGER_EMAIL || 'manager.alpha@nexora.com',
  seedManagerPassword: process.env.SEED_MANAGER_PASSWORD || 'Manager@123456',
  seedUserEmail: process.env.SEED_USER_EMAIL || 'user.john@nexora.com',
  seedUserPassword: process.env.SEED_USER_PASSWORD || 'User@123456',
  neverBounceApiKey: process.env.NEVERBOUNCE_API_KEY || '',
};
