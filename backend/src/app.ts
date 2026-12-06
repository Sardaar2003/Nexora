import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import groupRoutes from './routes/groupRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import orderTypeRoutes from './routes/orderTypeRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import apiLogRoutes from './routes/apiLogRoutes.js';
import neverbounceRoutes from './routes/neverbounceRoutes.js';

const app = express();

// Trust the first reverse proxy hop (Render / load balancer) so X-Forwarded-For & express-rate-limit resolve client IPs accurately
app.set('trust proxy', 1);

// Fast Response Payload Compression Middleware (Gzip/Brotli)
app.use(compression());

// Security Middlewares
app.use(helmet());
app.use(
  cors({
    origin: [config.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);

// Rate Limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests from this IP. Please try again after 15 minutes.',
    },
  },
});
app.use('/api', limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health & Keep-Alive Ping Endpoints
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'UP',
    system: 'NEXORA Portal API',
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'UP',
    system: 'NEXORA Portal API',
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/order-types', orderTypeRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/apilogs', apiLogRoutes);
app.use('/api/neverbounce', neverbounceRoutes);

// Error Handler
app.use(errorHandler);

export default app;
