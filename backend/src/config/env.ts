import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

const port = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`PORT must be a positive number, got "${process.env.PORT}"`);
}

const MIN_JWT_SECRET_LENGTH = 32;

// jsonwebtoken refuses a private key in PEM format here, however long it is
export function checkJwtSecret(value: string): string {
  if (value.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`);
  }
  try {
    jwt.sign({}, value);
  } catch (err) {
    throw new Error('JWT_SECRET must be plain random text, not a private key', { cause: err });
  }
  return value;
}

const jwtSecret = checkJwtSecret(required('JWT_SECRET'));

// Fail at startup instead of on the first signup or login. Signing a throwaway token tells
// us whether jsonwebtoken accepts the value. A bare number like "3600" is rejected too:
// jsonwebtoken reads a numeric string as milliseconds, so the token would last 3.6 seconds.
// Values like "0s" or "-1h" sign fine but give tokens that are already expired.
export function checkJwtExpiresIn(value: string): string {
  if (/^\d+$/.test(value.trim())) {
    throw new Error(`JWT_EXPIRES_IN needs a unit, for example "${value.trim()}s" or "1h", got "${value}"`);
  }
  let token: string;
  try {
    token = jwt.sign({}, jwtSecret, { expiresIn: value as SignOptions['expiresIn'] });
  } catch {
    throw new Error(`JWT_EXPIRES_IN is not a valid duration (try "1d" or "12h"), got "${value}"`);
  }
  const { iat, exp } = jwt.decode(token) as JwtPayload;
  if (iat === undefined || exp === undefined || exp <= iat) {
    throw new Error(`JWT_EXPIRES_IN must be at least one second, got "${value}"`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port,
  logLevel: process.env.LOG_LEVEL ?? 'info',
  mongodbUri: required('MONGODB_URI'),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  jwtSecret,
  jwtExpiresIn: checkJwtExpiresIn(process.env.JWT_EXPIRES_IN ?? '1d'),
};
