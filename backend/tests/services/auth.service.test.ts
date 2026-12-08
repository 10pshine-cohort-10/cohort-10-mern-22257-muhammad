import bcrypt from 'bcryptjs';
import { expect } from 'chai';
import sinon from 'sinon';
import { userRepository } from '../../src/repositories/user.repository';
import { authService } from '../../src/services/auth.service';
import { User, UserWithPassword } from '../../src/types';
import { AppError } from '../../src/utils/AppError';
import { verifyToken } from '../../src/utils/token';

const user: User = {
  id: '6650f0c2a1b2c3d4e5f60718',
  name: 'Sara',
  email: 'sara@example.com',
  createdAt: new Date('2026-12-01T10:00:00Z'),
};

function expectAppError(err: unknown, status: number, message: string): void {
  expect(err).to.be.instanceOf(AppError);
  expect((err as AppError).status).to.equal(status);
  expect((err as AppError).message).to.equal(message);
}

describe('authService', () => {
  let storedUser: UserWithPassword;

  before(() => {
    // A low cost factor keeps the test fast. The real one is 10.
    return bcrypt.hash('correct-password', 4).then((passwordHash) => {
      storedUser = { ...user, passwordHash };
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('signup', () => {
    it('stores a hash instead of the plain password and returns a token for the new user', () => {
      const create = sinon.stub(userRepository, 'create').resolves(user);

      return authService
        .signup({ name: 'Sara', email: 'sara@example.com', password: 'correct-password' })
        .then((result) => {
          const saved = create.firstCall.args[0];
          expect(saved.passwordHash).to.not.equal('correct-password');
          expect(bcrypt.compareSync('correct-password', saved.passwordHash)).to.equal(true);
          expect(result.user).to.deep.equal(user);
          expect(verifyToken(result.token).id).to.equal(user.id);
        });
    });

    it('passes the 409 from the repository through unchanged', () => {
      sinon.stub(userRepository, 'create').rejects(new AppError('An account with this email already exists', 409));

      return authService.signup({ name: 'Sara', email: 'sara@example.com', password: 'correct-password' }).then(
        () => expect.fail('signup should have thrown'),
        (err: unknown) => expectAppError(err, 409, 'An account with this email already exists'),
      );
    });
  });

  describe('login', () => {
    it('returns the user without the password hash and a token when the password is right', () => {
      sinon.stub(userRepository, 'findByEmailWithPassword').resolves(storedUser);

      return authService.login({ email: 'sara@example.com', password: 'correct-password' }).then((result) => {
        expect(result.user).to.deep.equal(user);
        expect(result.user).to.not.have.property('passwordHash');
        expect(verifyToken(result.token).id).to.equal(user.id);
      });
    });

    it('returns 401 when the password is wrong', () => {
      sinon.stub(userRepository, 'findByEmailWithPassword').resolves(storedUser);

      return authService.login({ email: 'sara@example.com', password: 'wrong-password' }).then(
        () => expect.fail('login should have thrown'),
        (err: unknown) => expectAppError(err, 401, 'Invalid email or password'),
      );
    });

    it('returns the same 401 when the email does not exist', () => {
      sinon.stub(userRepository, 'findByEmailWithPassword').resolves(null);

      return authService.login({ email: 'nobody@example.com', password: 'whatever' }).then(
        () => expect.fail('login should have thrown'),
        (err: unknown) => expectAppError(err, 401, 'Invalid email or password'),
      );
    });

    it('still runs a bcrypt comparison for an unknown email, so the timing gives nothing away', () => {
      sinon.stub(userRepository, 'findByEmailWithPassword').resolves(null);
      const compare = sinon.spy(bcrypt, 'compare');

      return authService.login({ email: 'nobody@example.com', password: 'whatever' }).then(
        () => expect.fail('login should have thrown'),
        () => {
          expect(compare.calledOnce).to.equal(true);
          expect(compare.firstCall.args[0]).to.equal('whatever');
          expect(String(compare.firstCall.args[1])).to.match(/^\$2[aby]\$10\$/);
        },
      );
    });

    it('wraps an unexpected error with context', () => {
      const dbError = new Error('connection lost');
      sinon.stub(userRepository, 'findByEmailWithPassword').rejects(dbError);

      return authService.login({ email: 'sara@example.com', password: 'correct-password' }).then(
        () => expect.fail('login should have thrown'),
        (err: unknown) => {
          expect((err as Error).message).to.equal('Login failed');
          expect((err as Error).cause).to.equal(dbError);
        },
      );
    });
  });

  describe('getCurrentUser', () => {
    it('returns the user for a known id', () => {
      sinon.stub(userRepository, 'findById').resolves(user);

      return authService.getCurrentUser(user.id).then((found) => {
        expect(found).to.deep.equal(user);
      });
    });

    it('returns 401 when the account no longer exists', () => {
      sinon.stub(userRepository, 'findById').resolves(null);

      return authService.getCurrentUser(user.id).then(
        () => expect.fail('getCurrentUser should have thrown'),
        (err: unknown) => expectAppError(err, 401, 'Invalid or expired token'),
      );
    });
  });
});
