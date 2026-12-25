import { expect } from 'chai';
import { Types } from 'mongoose';
import sinon, { SinonStub } from 'sinon';
import { NoteModel } from '../../src/models/note.model';
import { noteRepository } from '../../src/repositories/note.repository';

interface StoredNote {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

// Stands in for a Mongoose query so .sort().lean().exec() can be chained in tests
interface FakeQuery<T> {
  sort: SinonStub<[Record<string, 1 | -1>], FakeQuery<T>>;
  lean: SinonStub<[], FakeQuery<T>>;
  exec: SinonStub<[], Promise<T>>;
}

function fakeQuery<T>(result: T): FakeQuery<T> {
  const query: FakeQuery<T> = {
    sort: sinon.stub<[Record<string, 1 | -1>], FakeQuery<T>>(),
    lean: sinon.stub<[], FakeQuery<T>>(),
    exec: sinon.stub<[], Promise<T>>().resolves(result),
  };
  query.sort.returns(query);
  query.lean.returns(query);
  return query;
}

type CreateResult = Awaited<ReturnType<typeof NoteModel.create>>;
type FindQuery = ReturnType<typeof NoteModel.find>;
type FindOneQuery = ReturnType<typeof NoteModel.findOne>;
type UpdateQuery = ReturnType<typeof NoteModel.findOneAndUpdate>;
type DeleteQuery = ReturnType<typeof NoteModel.deleteOne>;

const userId = new Types.ObjectId().toString();
const stored: StoredNote = {
  _id: new Types.ObjectId(),
  userId: new Types.ObjectId(userId),
  title: 'Shopping',
  content: '<p>milk</p>',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  updatedAt: new Date('2026-12-02T10:00:00Z'),
};
const noteId = stored._id.toString();

describe('noteRepository', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('create saves the note for the user and returns it without userId', () => {
    const create = sinon.stub(NoteModel, 'create').resolves({ toObject: () => stored } as unknown as CreateResult);

    return noteRepository.create(userId, { title: 'Shopping', content: '<p>milk</p>' }).then((note) => {
      expect(create.firstCall.args[0]).to.deep.equal({ userId, title: 'Shopping', content: '<p>milk</p>' });
      expect(note).to.deep.equal({
        id: noteId,
        title: 'Shopping',
        content: '<p>milk</p>',
        createdAt: stored.createdAt,
        updatedAt: stored.updatedAt,
      });
    });
  });

  it('findAllByUser only asks for this user and sorts by last update, newest first', () => {
    const query = fakeQuery([stored]);
    const find = sinon.stub(NoteModel, 'find').returns(query as unknown as FindQuery);

    return noteRepository.findAllByUser(userId).then((notes) => {
      expect(find.firstCall.args[0]).to.deep.equal({ userId });
      expect(query.sort.calledWith({ updatedAt: -1, _id: -1 })).to.equal(true);
      expect(notes.map((n) => n.id)).to.deep.equal([noteId]);
    });
  });

  it('findAllByUser adds the search, the date and the sort order, still scoped to the user', () => {
    const query = fakeQuery([stored]);
    const find = sinon.stub(NoteModel, 'find').returns(query as unknown as FindQuery);
    const updatedSince = new Date('2026-12-01T00:00:00Z');

    return noteRepository.findAllByUser(userId, { search: 'milk', updatedSince, oldestFirst: true }).then(() => {
      const filter = find.firstCall.args[0] as unknown as {
        userId: string;
        $or: [{ title: RegExp }, { content: RegExp }];
        updatedAt: { $gte: Date };
      };
      expect(filter.userId).to.equal(userId);
      expect(filter.$or[0].title.test('Milk run')).to.equal(true);
      expect(filter.$or[1].content.test('<p>milk</p>')).to.equal(true);
      expect(filter.updatedAt.$gte).to.equal(updatedSince);
      expect(query.sort.calledWith({ updatedAt: 1, _id: 1 })).to.equal(true);
    });
  });

  it('createMany saves every note for the user in one insert', () => {
    const insertMany = sinon
      .stub(NoteModel, 'insertMany')
      .resolves([stored, stored] as unknown as Awaited<ReturnType<typeof NoteModel.insertMany>>);
    const notes = [
      { title: 'One', content: '' },
      { title: 'Two', content: '<p>x</p>' },
    ];

    return noteRepository.createMany(userId, notes).then((count) => {
      expect(count).to.equal(2);
      expect(insertMany.calledOnce).to.equal(true);
      expect(insertMany.firstCall.args[0]).to.deep.equal([
        { userId, title: 'One', content: '' },
        { userId, title: 'Two', content: '<p>x</p>' },
      ]);
    });
  });

  it('findOwned filters by both note id and owner', () => {
    const findOne = sinon.stub(NoteModel, 'findOne').returns(fakeQuery(stored) as unknown as FindOneQuery);

    return noteRepository.findOwned(noteId, userId).then((note) => {
      expect(findOne.firstCall.args[0]).to.deep.equal({ _id: noteId, userId });
      expect(note?.title).to.equal('Shopping');
    });
  });

  it('findOwned returns null for an invalid id without querying', () => {
    const findOne = sinon.stub(NoteModel, 'findOne');

    return noteRepository.findOwned('123', userId).then((note) => {
      expect(note).to.equal(null);
      expect(findOne.called).to.equal(false);
    });
  });

  it('updateOwned scopes the update to the owner and runs the schema validators', () => {
    const update = sinon
      .stub(NoteModel, 'findOneAndUpdate')
      .returns(fakeQuery(stored) as unknown as UpdateQuery);
    const fields = { title: 'Shopping', content: '<p>milk</p>' };

    return noteRepository.updateOwned(noteId, userId, fields).then((note) => {
      expect(update.firstCall.args[0]).to.deep.equal({ _id: noteId, userId });
      expect(update.firstCall.args[1]).to.deep.equal(fields);
      expect(update.firstCall.args[2]).to.include({ returnDocument: 'after', runValidators: true });
      expect(note?.id).to.equal(noteId);
    });
  });

  it('updateOwned only matches the version the client last saw, when given', () => {
    const update = sinon.stub(NoteModel, 'findOneAndUpdate').returns(fakeQuery(null) as unknown as UpdateQuery);
    const lastSeen = stored.updatedAt;

    return noteRepository.updateOwned(noteId, userId, { title: 'x', content: '' }, lastSeen).then((note) => {
      expect(update.firstCall.args[0]).to.deep.equal({ _id: noteId, userId, updatedAt: lastSeen });
      expect(note).to.equal(null);
    });
  });

  it('updateOwned returns null when the user has no such note', () => {
    sinon.stub(NoteModel, 'findOneAndUpdate').returns(fakeQuery(null) as unknown as UpdateQuery);

    return noteRepository.updateOwned(noteId, userId, { title: 'x', content: '' }).then((note) => {
      expect(note).to.equal(null);
    });
  });

  it('deleteOwned reports whether a note was actually deleted', () => {
    const deleteOne = sinon.stub(NoteModel, 'deleteOne');
    deleteOne.onFirstCall().returns(fakeQuery({ deletedCount: 1 }) as unknown as DeleteQuery);
    deleteOne.onSecondCall().returns(fakeQuery({ deletedCount: 0 }) as unknown as DeleteQuery);

    return noteRepository
      .deleteOwned(noteId, userId)
      .then((first) => {
        expect(first).to.equal(true);
        expect(deleteOne.firstCall.args[0]).to.deep.equal({ _id: noteId, userId });
        return noteRepository.deleteOwned(noteId, userId);
      })
      .then((second) => {
        expect(second).to.equal(false);
      });
  });

  it('wraps database errors with context and keeps the original as the cause', () => {
    const dbError = new Error('connection lost');
    sinon.stub(NoteModel, 'find').returns({
      sort: () => ({ lean: () => ({ exec: () => Promise.reject(dbError) }) }),
    } as unknown as FindQuery);

    return noteRepository.findAllByUser(userId).then(
      () => expect.fail('findAllByUser should have thrown'),
      (err: unknown) => {
        expect((err as Error).message).to.equal('Failed to list notes');
        expect((err as Error).cause).to.equal(dbError);
      },
    );
  });
});
