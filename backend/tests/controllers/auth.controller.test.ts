import { expect } from 'chai';
import { NextFunction, Request, Response } from 'express';
import sinon, { SinonStub } from 'sinon';
import { authController } from '../../src/controllers/auth.controller';
import { authService } from '../../src/services/auth.service';
import { AuthResult, AuthUser, User, UserResponse } from '../../src/types';
import { AppError } from '../../src/utils/AppError';

interface FakeLog {
  info: SinonStub<unknown[], void>;
  warn: SinonStub<unknown[], void>;
}

interface FakeRequest {
  body?: unknown;
  user?: AuthUser;
  log: FakeLog;
}

interface FakeResponse<T> {
  status: SinonStub<[number], FakeResponse<T>>;
  json: SinonStub<[T], FakeResponse<T>>;
  end: SinonStub<[], FakeResponse<T>>;
}

function fakeRequest(fields: Omit<FakeRequest, 'log'> = {}): FakeRequest {
  return { ...fields, log: { info: sinon.stub<unknown[], void>(), warn: sinon.stub<unknown[], void>() } };
}

function fakeResponse<T>(): FakeResponse<T> {
  const res: FakeResponse<T> = {
    status: sinon.stub<[number], FakeResponse<T>>(),
    json: sinon.stub<[T], FakeResponse<T>>(),
    end: sinon.stub<[], FakeResponse<T>>(),
  };
  res.status.returns(res);
  res.json.returns(res);
  res.end.returns(res);
  return res;
}

const asRequest = (req: FakeRequest): Request => req as unknown as Request;
const asResponse = <T>(res: FakeResponse<T>): Response<T> => res as unknown as Response<T>;

const user: User = {
  id: '6650f0c2a1b2c3d4e5f60718',
  name: 'Sara',
  email: 'sara@example.com',
  createdAt: new Date('2026-12-01T10:00:00Z'),
};
const authResult: AuthResult = { user, token: 'signed.jwt.token' };

describe('authController', () => {
  let next: SinonStub<[unknown?], void>;

  beforeEach(() => {
    next = sinon.stub<[unknown?], void>();
  });

  afterEach(() => {
    sinon.restore();
  });

  const nextFn = (): NextFunction => next as unknown as NextFunction;

  describe('signup', () => {
    it('responds 201 with the user and token', () => {
      const signup = sinon.stub(authService, 'signup').resolves(authResult);
      const req = fakeRequest({ body: { name: ' Sara ', email: 'Sara@Example.com', password: 'long-enough' } });
      const res = fakeResponse<AuthResult>();

      return authController.signup(asRequest(req), asResponse(res), nextFn()).then(() => {
        expect(signup.firstCall.args[0]).to.deep.equal({
          name: 'Sara',
          email: 'sara@example.com',
          password: 'long-enough',
        });
        expect(res.status.calledWith(201)).to.equal(true);
        expect(res.json.firstCall.args[0]).to.deep.equal(authResult);
        expect(req.log.info.calledOnce).to.equal(true);
      });
    });

    it('passes a 400 to next and skips the service when the body is invalid', () => {
      const signup = sinon.stub(authService, 'signup');
      const req = fakeRequest({ body: { name: 'Sara', email: 'not-an-email', password: 'long-enough' } });

      return authController.signup(asRequest(req), asResponse(fakeResponse<AuthResult>()), nextFn()).then(() => {
        const err = next.firstCall.args[0];
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).status).to.equal(400);
        expect((err as AppError).message).to.equal('Email is not valid');
        expect(signup.called).to.equal(false);
      });
    });

    it('rejects a name that fits as characters but is over the limit the database uses', () => {
      // 51 emoji are 51 characters but 102 UTF-16 units, over the model's maxlength of 100
      const req = fakeRequest({ body: { name: '\u{1F600}'.repeat(51), email: 'sara@example.com', password: 'long-enough' } });

      return authController.signup(asRequest(req), asResponse(fakeResponse<AuthResult>()), nextFn()).then(() => {
        expect((next.firstCall.args[0] as AppError).message).to.equal('Name is too long');
      });
    });

    it('rejects a password shorter than 8 characters', () => {
      const req = fakeRequest({ body: { name: 'Sara', email: 'sara@example.com', password: 'short' } });

      return authController.signup(asRequest(req), asResponse(fakeResponse<AuthResult>()), nextFn()).then(() => {
        expect((next.firstCall.args[0] as AppError).message).to.equal('Password must be at least 8 characters');
      });
    });
  });

  describe('login', () => {
    it('responds with the user and token', () => {
      sinon.stub(authService, 'login').resolves(authResult);
      const req = fakeRequest({ body: { email: 'sara@example.com', password: 'long-enough' } });
      const res = fakeResponse<AuthResult>();

      return authController.login(asRequest(req), asResponse(res), nextFn()).then(() => {
        expect(res.json.firstCall.args[0]).to.deep.equal(authResult);
        expect(next.called).to.equal(false);
      });
    });

    it('logs a warning and passes the 401 on when the login fails', () => {
      const failure = new AppError('Invalid email or password', 401);
      sinon.stub(authService, 'login').rejects(failure);
      const req = fakeRequest({ body: { email: 'sara@example.com', password: 'wrong-password' } });

      return authController.login(asRequest(req), asResponse(fakeResponse<AuthResult>()), nextFn()).then(() => {
        expect(req.log.warn.calledWith('Failed login attempt')).to.equal(true);
        expect(next.calledWith(failure)).to.equal(true);
      });
    });
  });

  describe('logout', () => {
    it('responds 204 with no body', () => {
      const req = fakeRequest({ user: { id: user.id } });
      const res = fakeResponse<unknown>();

      authController.logout(asRequest(req), asResponse(res));

      expect(res.status.calledWith(204)).to.equal(true);
      expect(res.end.calledOnce).to.equal(true);
    });
  });

  describe('me', () => {
    it('responds with the current user', () => {
      sinon.stub(authService, 'getCurrentUser').resolves(user);
      const res = fakeResponse<UserResponse>();

      return authController.me(asRequest(fakeRequest({ user: { id: user.id } })), asResponse(res), nextFn()).then(() => {
        expect(res.json.firstCall.args[0]).to.deep.equal({ user });
      });
    });

    it('passes a 401 to next when there is no user on the request', () => {
      const getCurrentUser = sinon.stub(authService, 'getCurrentUser');

      return authController.me(asRequest(fakeRequest()), asResponse(fakeResponse<UserResponse>()), nextFn()).then(() => {
        expect((next.firstCall.args[0] as AppError).status).to.equal(401);
        expect(getCurrentUser.called).to.equal(false);
      });
    });
  });
});
