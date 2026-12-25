import { expect } from 'chai';
import sinon from 'sinon';
import { noteRepository } from '../../src/repositories/note.repository';
import { notesService } from '../../src/services/notes.service';
import { Note } from '../../src/types';
import { AppError } from '../../src/utils/AppError';

const userId = '6650f0c2a1b2c3d4e5f60718';
const noteId = '6650f0c2a1b2c3d4e5f60799';
const note: Note = {
  id: noteId,
  title: 'Shopping',
  content: '<p>milk</p>',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  updatedAt: new Date('2026-12-01T10:00:00Z'),
};

function expectNotFound(err: unknown): void {
  expect(err).to.be.instanceOf(AppError);
  expect((err as AppError).status).to.equal(404);
  expect((err as AppError).message).to.equal('Note not found');
}

describe('notesService', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('create', () => {
    it('sanitises the content before saving it', () => {
      const create = sinon.stub(noteRepository, 'create').resolves(note);

      return notesService
        .create(userId, { title: 'Shopping', content: '<p>milk</p><script>alert(1)</script>' })
        .then((saved) => {
          expect(create.firstCall.args).to.deep.equal([userId, { title: 'Shopping', content: '<p>milk</p>' }]);
          expect(saved).to.deep.equal(note);
        });
    });

    it('wraps an unexpected error with context', () => {
      const dbError = new Error('connection lost');
      sinon.stub(noteRepository, 'create').rejects(dbError);

      return notesService.create(userId, { title: 'Shopping', content: '' }).then(
        () => expect.fail('create should have thrown'),
        (err: unknown) => {
          expect((err as Error).message).to.equal('Could not create the note');
          expect((err as Error).cause).to.equal(dbError);
        },
      );
    });
  });

  describe('list', () => {
    it("returns the user's notes", () => {
      const findAll = sinon.stub(noteRepository, 'findAllByUser').resolves([note]);

      return notesService.list(userId, { q: 'milk', sort: 'oldest' }).then((notes) => {
        expect(findAll.firstCall.args).to.deep.equal([
          userId,
          { search: 'milk', updatedSince: undefined, oldestFirst: true },
        ]);
        expect(notes).to.deep.equal([note]);
      });
    });

    it('turns the period into a start date', () => {
      // Local time, because "today" starts at the server's midnight
      const clock = sinon.useFakeTimers({ now: new Date(2026, 11, 25, 15, 30), toFake: ['Date'] });
      const findAll = sinon.stub(noteRepository, 'findAllByUser').resolves([]);

      return Promise.all([
        notesService.list(userId, { period: 'today', sort: 'newest' }),
        notesService.list(userId, { period: '7d', sort: 'newest' }),
        notesService.list(userId, { period: '30d', sort: 'newest' }),
      ])
        .then(() => {
          expect(findAll.getCalls().map((call) => call.args[1]?.updatedSince)).to.deep.equal([
            new Date(2026, 11, 25),
            new Date(2026, 11, 18, 15, 30),
            new Date(2026, 10, 25, 15, 30),
          ]);
        })
        .finally(() => clock.restore());
    });
  });

  describe('exportAll', () => {
    it('returns every note without its id', () => {
      const findAll = sinon.stub(noteRepository, 'findAllByUser').resolves([note]);

      return notesService.exportAll(userId).then((notes) => {
        expect(findAll.firstCall.args).to.deep.equal([userId]);
        expect(notes).to.deep.equal([
          { title: 'Shopping', content: '<p>milk</p>', createdAt: note.createdAt, updatedAt: note.updatedAt },
        ]);
      });
    });
  });

  describe('content that grows past the limit when sanitised', () => {
    // 50,000 characters, but each & is stored as the 5 characters of &amp;
    const growing = { title: 'Ampersands', content: '&'.repeat(50_000) };

    it('is not saved', () => {
      const create = sinon.stub(noteRepository, 'create');

      return notesService.create(userId, growing).then(
        () => expect.fail('create should have thrown'),
        (err: unknown) => {
          expect((err as AppError).status).to.equal(400);
          expect((err as AppError).message).to.equal('Note is too long');
          expect(create.called).to.equal(false);
        },
      );
    });

    it('is not imported, and the error says which note it was', () => {
      const createMany = sinon.stub(noteRepository, 'createMany');

      return notesService.importAll(userId, [{ title: 'Fine', content: '' }, growing]).then(
        () => expect.fail('importAll should have thrown'),
        (err: unknown) => {
          expect((err as AppError).status).to.equal(400);
          expect((err as AppError).message).to.equal('Note 2: Note is too long');
          expect(createMany.called).to.equal(false);
        },
      );
    });
  });

  describe('importAll', () => {
    it('sanitises each note and saves the last one first, so the order is kept', () => {
      const createMany = sinon.stub(noteRepository, 'createMany').resolves(2);
      const inputs = [
        { title: 'Newest', content: '<p>hi</p><script>alert(1)</script>' },
        { title: 'Older', content: '' },
      ];

      return notesService.importAll(userId, inputs).then((count) => {
        expect(count).to.equal(2);
        expect(createMany.firstCall.args).to.deep.equal([
          userId,
          [
            { title: 'Older', content: '' },
            { title: 'Newest', content: '<p>hi</p>' },
          ],
        ]);
      });
    });
  });

  describe('get', () => {
    it('returns the note when the user owns it', () => {
      const findOwned = sinon.stub(noteRepository, 'findOwned').resolves(note);

      return notesService.get(userId, noteId).then((found) => {
        expect(findOwned.calledWith(noteId, userId)).to.equal(true);
        expect(found).to.deep.equal(note);
      });
    });

    it('returns 404 when the note is missing or belongs to another user', () => {
      sinon.stub(noteRepository, 'findOwned').resolves(null);

      return notesService.get(userId, noteId).then(() => expect.fail('get should have thrown'), expectNotFound);
    });
  });

  describe('update', () => {
    it('sanitises the content and returns the updated note', () => {
      const updateOwned = sinon.stub(noteRepository, 'updateOwned').resolves(note);

      return notesService
        .update(userId, noteId, { title: 'Shopping', content: '<p onclick="x()">milk</p>' })
        .then((updated) => {
          expect(updateOwned.firstCall.args).to.deep.equal([
            noteId,
            userId,
            { title: 'Shopping', content: '<p>milk</p>' },
            undefined,
          ]);
          expect(updated).to.deep.equal(note);
        });
    });

    it('returns 409 when the note was changed after the client loaded it', () => {
      const updateOwned = sinon.stub(noteRepository, 'updateOwned').resolves(null);
      sinon.stub(noteRepository, 'findOwned').resolves(note);
      const updatedAt = new Date('2026-11-30T10:00:00Z');

      return notesService.update(userId, noteId, { title: 'Shopping', content: '', updatedAt }).then(
        () => expect.fail('update should have thrown'),
        (err: unknown) => {
          expect(updateOwned.firstCall.args[3]).to.equal(updatedAt);
          expect((err as AppError).status).to.equal(409);
        },
      );
    });

    it('returns 404, not 409, when the note was deleted in the meantime', () => {
      sinon.stub(noteRepository, 'updateOwned').resolves(null);
      sinon.stub(noteRepository, 'findOwned').resolves(null);

      return notesService
        .update(userId, noteId, { title: 'Shopping', content: '', updatedAt: new Date() })
        .then(() => expect.fail('update should have thrown'), expectNotFound);
    });

    it('returns 404 when the note belongs to another user', () => {
      sinon.stub(noteRepository, 'updateOwned').resolves(null);

      return notesService
        .update(userId, noteId, { title: 'Shopping', content: '' })
        .then(() => expect.fail('update should have thrown'), expectNotFound);
    });
  });

  describe('remove', () => {
    it('deletes the note when the user owns it', () => {
      const deleteOwned = sinon.stub(noteRepository, 'deleteOwned').resolves(true);

      return notesService.remove(userId, noteId).then(() => {
        expect(deleteOwned.calledWith(noteId, userId)).to.equal(true);
      });
    });

    it('returns 404 when nothing was deleted', () => {
      sinon.stub(noteRepository, 'deleteOwned').resolves(false);

      return notesService.remove(userId, noteId).then(() => expect.fail('remove should have thrown'), expectNotFound);
    });
  });
});
