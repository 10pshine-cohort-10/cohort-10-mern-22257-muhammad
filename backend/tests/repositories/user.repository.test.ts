import { expect } from 'chai';
import { Types } from 'mongoose';
import sinon, { SinonStub } from 'sinon';
import { UserModel } from '../../src/models/user.model';
import { userRepository } from '../../src/repositories/user.repository';
import { AppError } from '../../src/utils/AppError';

interface StoredUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
}

// Stands in for a Mongoose query so .select().lean().exec() can be chained in tests
interface FakeQuery {
  select: SinonStub<[string], FakeQuery>;
  lean: SinonStub<[], FakeQuery>;
  exec: SinonStub<[], Promise<StoredUser | null>>;
}

function fakeQuery(result: StoredUser | null): FakeQuery {
  const query: FakeQuery = {
    select: sinon.stub<[string], FakeQuery>(),
    lean: sinon.stub<[], FakeQuery>(),
    exec: sinon.stub<[], Promise<StoredUser | null>>().resolves(result),
  };
  query.select.returns(query);
  query.lean.returns(query);
  return query;
}

type CreateResult = Awaited<ReturnType<typeof UserModel.create>>;
type FindOneQuery = ReturnType<typeof UserModel.findOne>;
type FindByIdQuery = ReturnType<typeof UserModel.findById>;

const storedUser: StoredUser = {
  _id: new Types.ObjectId(),
  name: 'Sara',
  email: 'sara@example.com',
  passwordHash: '$2a$10$hashhashhash',
  createdAt: new Date('2026-12-01T10:00:00Z'),
};

const newUser = { name: 'Sara', email: 'sara@example.com', passwordHash: 'x' };

describe('userRepository', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('create', () => {
    it('returns the new user with a string id and without the password hash', () => {
      const created = { toObject: () => storedUser };
      sinon.stub(UserModel, 'create').resolves(created as unknown as CreateResult);

      return userRepository.create(newUser).then((user) => {
        expect(user).to.deep.equal({
          id: storedUser._id.toString(),
          name: 'Sara',
          email: 'sara@example.com',
          createdAt: storedUser.createdAt,
        });
      });
    });

    it('throws a 409 when the email is already taken', () => {
      sinon.stub(UserModel, 'create').rejects(Object.assign(new Error('E11000 duplicate key'), { code: 11000 }));

      return userRepository.create(newUser).then(
        () => expect.fail('create should have thrown'),
        (err: unknown) => {
          expect(err).to.be.instanceOf(AppError);
          expect((err as AppError).status).to.equal(409);
        },
      );
    });

    it('wraps other database errors and keeps the original as the cause', () => {
      const dbError = new Error('connection lost');
      sinon.stub(UserModel, 'create').rejects(dbError);

      return userRepository.create(newUser).then(
        () => expect.fail('create should have thrown'),
        (err: unknown) => {
          expect(err).to.not.be.instanceOf(AppError);
          expect((err as Error).message).to.equal('Failed to create user');
          expect((err as Error).cause).to.equal(dbError);
        },
      );
    });
  });

  describe('findByEmailWithPassword', () => {
    it('asks for the password hash and returns it with the user', () => {
      const query = fakeQuery(storedUser);
      const findOne = sinon.stub(UserModel, 'findOne').returns(query as unknown as FindOneQuery);

      return userRepository.findByEmailWithPassword('sara@example.com').then((user) => {
        expect(findOne.firstCall.args[0]).to.deep.equal({ email: 'sara@example.com' });
        expect(query.select.calledWith('+passwordHash')).to.equal(true);
        expect(user?.passwordHash).to.equal(storedUser.passwordHash);
        expect(user?.id).to.equal(storedUser._id.toString());
      });
    });

    it('returns null when no user has that email', () => {
      sinon.stub(UserModel, 'findOne').returns(fakeQuery(null) as unknown as FindOneQuery);

      return userRepository.findByEmailWithPassword('nobody@example.com').then((user) => {
        expect(user).to.equal(null);
      });
    });
  });

  describe('findById', () => {
    it('returns the user without the password hash', () => {
      sinon.stub(UserModel, 'findById').returns(fakeQuery(storedUser) as unknown as FindByIdQuery);

      return userRepository.findById(storedUser._id.toString()).then((user) => {
        expect(user).to.not.have.property('passwordHash');
        expect(user?.email).to.equal('sara@example.com');
      });
    });

    it('returns null for an id that is not a valid ObjectId, without querying', () => {
      const findById = sinon.stub(UserModel, 'findById');

      return userRepository.findById('not-an-id').then((user) => {
        expect(user).to.equal(null);
        expect(findById.called).to.equal(false);
      });
    });
  });
});
