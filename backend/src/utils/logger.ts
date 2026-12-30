import { randomUUID } from 'node:crypto';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { env } from '../config/env';

export const logger = pino({
  level: env.logLevel,
  redact: ['req.headers.authorization', 'req.headers.cookie'],
  transport: env.nodeEnv === 'development' ? { target: 'pino-pretty', options: { colorize: true } } : undefined,
});

interface LoggedRequest {
  url: string;
  query: Record<string, unknown>;
}

// Search text can come straight from a private note, so it stays out of the logs. The other
// parameters are still logged under query.
export function hideSearchText<T extends LoggedRequest>(req: T): T {
  const query = 'q' in req.query ? { ...req.query, q: '[Redacted]' } : req.query;
  return { ...req, url: req.url.split('?')[0], query };
}

export const httpLogger = pinoHttp({
  logger,
  serializers: { req: hideSearchText },
  genReqId: () => randomUUID(),
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
});
