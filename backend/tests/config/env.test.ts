import { generateKeyPairSync } from 'node:crypto';
import { expect } from 'chai';
import { checkJwtExpiresIn, checkJwtSecret } from '../../src/config/env';

describe('checkJwtSecret', () => {
  it('accepts 32 or more characters', () => {
    expect(checkJwtSecret('x'.repeat(32))).to.equal('x'.repeat(32));
  });

  it('rejects a short secret', () => {
    expect(() => checkJwtSecret('x'.repeat(31))).to.throw('JWT_SECRET must be at least 32 characters long');
  });

  it('rejects a private key without showing it in the error', () => {
    const { privateKey } = generateKeyPairSync('ec', {
      namedCurve: 'P-256',
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });

    expect(() => checkJwtSecret(privateKey)).to.throw(/^JWT_SECRET must be plain random text, not a private key$/);
  });
});

describe('checkJwtExpiresIn', () => {
  it('accepts durations with a unit', () => {
    expect(checkJwtExpiresIn('1d')).to.equal('1d');
    expect(checkJwtExpiresIn('12h')).to.equal('12h');
    expect(checkJwtExpiresIn('30 minutes')).to.equal('30 minutes');
  });

  it('rejects a value jsonwebtoken cannot parse', () => {
    expect(() => checkJwtExpiresIn('not-a-duration')).to.throw('JWT_EXPIRES_IN is not a valid duration');
  });

  it('rejects an empty value', () => {
    expect(() => checkJwtExpiresIn('')).to.throw('JWT_EXPIRES_IN is not a valid duration');
  });

  it('rejects a bare number, which jsonwebtoken would read as milliseconds', () => {
    expect(() => checkJwtExpiresIn('3600')).to.throw('JWT_EXPIRES_IN needs a unit, for example "3600s"');
  });

  it('rejects zero and negative durations, which give tokens that are already expired', () => {
    expect(() => checkJwtExpiresIn('0s')).to.throw('JWT_EXPIRES_IN must be at least one second');
    expect(() => checkJwtExpiresIn('-1h')).to.throw('JWT_EXPIRES_IN must be at least one second');
  });
});
