import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { env, validateEnv } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import adminRoutes from './routes/adminRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import journalRoutes from './routes/journalRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import userRoutes from './routes/userRoutes.js';
import { UPLOAD_DIR, ensureUploadDir } from './utils/fileHelper.js';
import { disconnectPrisma } from './utils/prismaClient.js';
import { sendSuccess } from './utils/responseHelper.js';

validateEnv();
ensureUploadDir();

const app = express();

app.use(
  cors({
    exposedHeaders: ['Content-Disposition'],
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets
app.use('/uploads', express.static(UPLOAD_DIR, { dotfiles: 'ignore' }));
app.use(express.static(path.resolve(process.cwd(), 'public')));

// Health check
app.get('/api/health', (_req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Asset Tracker Journal API berjalan normal.',
    data: {
      env: env.nodeEnv,
      timestamp: new Date().toISOString(),
    },
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);

// 404 & global error handler (wajib paling bawah)
app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(env.port, () => {
  console.log(`Server berjalan di http://localhost:${env.port} (${env.nodeEnv})`);
});

async function shutdown(signal) {
  console.log(`Menerima ${signal}, menutup server...`);
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));