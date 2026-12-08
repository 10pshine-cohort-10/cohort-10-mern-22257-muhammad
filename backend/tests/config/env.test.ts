import { expect } from 'chai';
import { checkJwtExpiresIn } from '../../src/config/env';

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
