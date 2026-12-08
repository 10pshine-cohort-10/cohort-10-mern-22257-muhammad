import { expect } from 'chai';
import { signupSchema } from '../../src/schemas/auth.schema';

const validSignup = { name: 'Sara', email: 'sara@example.com' };

describe('signupSchema password', () => {
  it('accepts a 72 character ASCII password', () => {
    const result = signupSchema.safeParse({ ...validSignup, password: 'a'.repeat(72) });
    expect(result.success).to.equal(true);
  });

  it('rejects a 73 character ASCII password', () => {
    const result = signupSchema.safeParse({ ...validSignup, password: 'a'.repeat(73) });
    expect(result.success).to.equal(false);
  });

  it('rejects a password under 72 characters that is over 72 bytes', () => {
    // 37 characters but 73 bytes, bcrypt would drop the last character
    const result = signupSchema.safeParse({ ...validSignup, password: 'é'.repeat(36) + 'A' });
    expect(result.success).to.equal(false);
    expect(result.error?.issues[0].message).to.match(/^Password is too long/);
  });

  it('accepts a multi-byte password that fits in 72 bytes', () => {
    const result = signupSchema.safeParse({ ...validSignup, password: 'é'.repeat(36) });
    expect(result.success).to.equal(true);
  });
});
