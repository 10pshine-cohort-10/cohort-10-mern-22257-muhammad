import cors from 'cors';
import express, { Express } from 'express';
import { env } from './config/env';
import { requireAuth } from './middleware/auth';
import { errorHandler, notFound } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';
import healthRoutes from './routes/health.routes';
import notesRoutes from './routes/notes.routes';
import { httpLogger } from './utils/logger';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(httpLogger);
  app.use(cors({ origin: env.corsOrigin }));
  // An exported file can be much bigger than one note. Only logged-in users get the larger limit
  app.post('/api/notes/import', requireAuth, express.json({ limit: '5mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/notes', notesRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
