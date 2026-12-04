import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export type Order360Env = 'test' | 'live';

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/nexora_portal',
  jwtSecret: process.env.JWT_SECRET || 'nexora_super_secret_jwt_key_2026_enterprise',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  importSaleApiToken: process.env.IMPORT_SALE_API_TOKEN || 'sample_token_nexora_boilfrog',
  order360Env: (process.env.ORDER360_ENV === 'live' ? 'live' : 'test') as Order360Env,
  order360TestUrl: process.env.ORDER360_TEST_URL || 'https://staging-api.order360.io/oms/xml-proxy/importSale',
  order360LiveUrl: process.env.ORDER360_LIVE_URL || 'https://api.order360.io/oms/xml-proxy/importSale',
  order360TestApiKey: process.env.ORDER360_TEST_API_KEY || process.env.ORDER360_API_KEY || '',
  order360LiveApiKey: process.env.ORDER360_LIVE_API_KEY || '',
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@nexora.com',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@123456',
  seedManagerEmail: process.env.SEED_MANAGER_EMAIL || 'manager.alpha@nexora.com',
  seedManagerPassword: process.env.SEED_MANAGER_PASSWORD || 'Manager@123456',
  seedUserEmail: process.env.SEED_USER_EMAIL || 'user.john@nexora.com',
  seedUserPassword: process.env.SEED_USER_PASSWORD || 'User@123456',
  neverBounceApiKey: process.env.NEVERBOUNCE_API_KEY || '',
};

export function resolveOrder360Config(envOverride?: Order360Env): {
  env: Order360Env;
  url: string;
  apiKey: string;
  host: string;
} {
  const activeEnv: Order360Env = envOverride === 'live' ? 'live' : envOverride === 'test' ? 'test' : config.order360Env;
  const url = activeEnv === 'live' ? config.order360LiveUrl : config.order360TestUrl;
  const apiKey = activeEnv === 'live' ? config.order360LiveApiKey : config.order360TestApiKey;
  let host = activeEnv === 'live' ? 'api.order360.io' : 'staging-api.order360.io';
  try {
    host = new URL(url).host;
  } catch {
    // Keep default host
  }
  return { env: activeEnv, url, apiKey, host };
}
