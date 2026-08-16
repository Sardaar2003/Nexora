import app from './app.js';
import { config } from './config/env.js';
import { connectDB } from './config/db.js';
import { logger } from './utils/logger.js';

async function startServer() {
  await connectDB();

  app.listen(config.port, () => {
    logger.info(`🚀 NEXORA Backend Server running on http://localhost:${config.port}`);
    logger.info(`Environment: ${config.nodeEnv}`);
  });
}

startServer().catch(err => {
  logger.error(`Fatal error starting server: ${err.message}`);
  process.exit(1);
});
