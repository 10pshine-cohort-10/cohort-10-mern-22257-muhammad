import { expect } from 'chai';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import sinon, { SinonStub } from 'sinon';
import { requireAuth } from '../../src/middleware/auth';
import { AuthUser } from '../../src/types';
import { AppError } from '../../src/utils/AppError';
import { signToken } from '../../src/utils/token';

interface FakeRequest {
  headers: { authorization?: string };
  user?: AuthUser;
}

function runMiddleware(authorization?: string): { req: FakeRequest; next: SinonStub<[unknown?], void> } {
  const req: FakeRequest = { headers: { authorization } };
  const next = sinon.stub<[unknown?], void>();
  requireAuth(req as unknown as Request, {} as Response, next as unknown as NextFunction);
  return { req, next };
}

function expect401(next: SinonStub<[unknown?], void>, message: string): void {
  const err = next.firstCall.args[0];
  expect(err).to.be.instanceOf(AppError);
  expect((err as AppError).status).to.equal(401);
  expect((err as AppError).message).to.equal(message);
}

describe('requireAuth middleware', () => {
  const userId = '6650f0c2a1b2c3d4e5f60718';

  it('puts the user id on the request and calls next with no error for a valid token', () => {
    const { req, next } = runMiddleware(`Bearer ${signToken(userId)}`);

    expect(req.user).to.deep.equal({ id: userId });
    expect(next.calledOnceWithExactly()).to.equal(true);
  });

  it('returns 401 when there is no Authorization header', () => {
    const { req, next } = runMiddleware();

    expect401(next, 'Authentication required');
    expect(req.user).to.equal(undefined);
  });

  it('returns 401 when the header is not a Bearer token', () => {
    const { next } = runMiddleware('Basic c2FyYTpwYXNz');

    expect401(next, 'Authentication required');
  });

  it('returns 401 for a token signed with a different secret', () => {
    const forged = jwt.sign({}, 'some-other-secret-that-is-also-long-enough', { subject: userId });

    const { next } = runMiddleware(`Bearer ${forged}`);

    expect401(next, 'Invalid or expired token');
  });

  it('returns 401 for an expired token', () => {
    const expired = jwt.sign({ exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET ?? '', {
      subject: userId,
    });

    const { next } = runMiddleware(`Bearer ${expired}`);

    expect401(next, 'Invalid or expired token');
  });

  it('returns 401 for a token without a subject', () => {
    const noSubject = jwt.sign({}, process.env.JWT_SECRET ?? '');

    const { next } = runMiddleware(`Bearer ${noSubject}`);

    expect401(next, 'Invalid or expired token');
  });
});
