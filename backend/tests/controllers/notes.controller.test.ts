import { expect } from 'chai';
import sinon from 'sinon';
import { notesController } from '../../src/controllers/notes.controller';
import { notesService } from '../../src/services/notes.service';
import { ExportResponse, ImportResponse, Note, NoteResponse, NotesResponse } from '../../src/types';
import { AppError } from '../../src/utils/AppError';
import {
  FakeNext,
  asNext,
  asRequest,
  asResponse,
  fakeNext,
  fakeRequest,
  fakeResponse,
} from '../helpers/fakeExpress';

const userId = '6650f0c2a1b2c3d4e5f60718';
const noteId = '6650f0c2a1b2c3d4e5f60799';
const note: Note = {
  id: noteId,
  title: 'Shopping',
  content: '<p>milk</p>',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  updatedAt: new Date('2026-12-01T10:00:00Z'),
};

describe('notesController', () => {
  let next: FakeNext;

  beforeEach(() => {
    next = fakeNext();
  });

  afterEach(() => {
    sinon.restore();
  });

  it('list responds with the current user\'s notes', () => {
    const list = sinon.stub(notesService, 'list').resolves([note]);
    const res = fakeResponse<NotesResponse>();

    return notesController.list(asRequest(fakeRequest({ user: { id: userId } })), asResponse(res), asNext(next)).then(() => {
      expect(list.calledWith(userId)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.equal({ notes: [note] });
    });
  });

  it('list passes the checked search options to the service', () => {
    const list = sinon.stub(notesService, 'list').resolves([]);
    const req = fakeRequest({ user: { id: userId }, query: { q: ' milk ', period: '7d', sort: 'oldest', extra: 'x' } });

    return notesController.list(asRequest(req), asResponse(fakeResponse<NotesResponse>()), asNext(next)).then(() => {
      expect(list.firstCall.args).to.deep.equal([userId, { q: 'milk', period: '7d', sort: 'oldest' }]);
    });
  });

  it('exportAll sends the notes as a file and logs how many', () => {
    const exported = [{ title: 'Shopping', content: '', createdAt: note.createdAt, updatedAt: note.updatedAt }];
    sinon.stub(notesService, 'exportAll').resolves(exported);
    const req = fakeRequest({ user: { id: userId } });
    const res = fakeResponse<ExportResponse>();

    return notesController.exportAll(asRequest(req), asResponse(res), asNext(next)).then(() => {
      expect(res.attachment.calledWith('notes.json')).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.equal({ notes: exported });
      expect(req.log.info.calledWith({ userId, count: 1 }, 'Notes exported')).to.equal(true);
    });
  });

  it('importAll responds 201 with the number of notes and logs it', () => {
    const importAll = sinon.stub(notesService, 'importAll').resolves(1);
    const req = fakeRequest({ user: { id: userId }, body: { notes: [{ title: 'Shopping' }] } });
    const res = fakeResponse<ImportResponse>();

    return notesController.importAll(asRequest(req), asResponse(res), asNext(next)).then(() => {
      expect(importAll.firstCall.args).to.deep.equal([userId, [{ title: 'Shopping', content: '' }]]);
      expect(res.status.calledWith(201)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.equal({ imported: 1 });
      expect(req.log.info.calledWith({ userId, count: 1 }, 'Notes imported')).to.equal(true);
    });
  });

  it('create responds 201, trims the title and logs the new note id', () => {
    const create = sinon.stub(notesService, 'create').resolves(note);
    const req = fakeRequest({ user: { id: userId }, body: { title: '  Shopping  ', content: '<p>milk</p>' } });
    const res = fakeResponse<NoteResponse>();

    return notesController.create(asRequest(req), asResponse(res), asNext(next)).then(() => {
      expect(create.firstCall.args).to.deep.equal([userId, { title: 'Shopping', content: '<p>milk</p>' }]);
      expect(res.status.calledWith(201)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.equal({ note });
      expect(req.log.info.calledWith({ userId, noteId }, 'Note created')).to.equal(true);
    });
  });

  it('create defaults missing content to an empty string', () => {
    const create = sinon.stub(notesService, 'create').resolves(note);
    const req = fakeRequest({ user: { id: userId }, body: { title: 'Empty note' } });

    return notesController.create(asRequest(req), asResponse(fakeResponse<NoteResponse>()), asNext(next)).then(() => {
      expect(create.firstCall.args[1]).to.deep.equal({ title: 'Empty note', content: '' });
    });
  });

  it('create passes a 400 to next and skips the service when the title is blank', () => {
    const create = sinon.stub(notesService, 'create');
    const req = fakeRequest({ user: { id: userId }, body: { title: '   ', content: '' } });

    return notesController.create(asRequest(req), asResponse(fakeResponse<NoteResponse>()), asNext(next)).then(() => {
      const err = next.firstCall.args[0] as AppError;
      expect(err.status).to.equal(400);
      expect(err.message).to.equal('Title is required');
      expect(create.called).to.equal(false);
    });
  });

  it('get passes the note id from the URL and the user id from the token', () => {
    const get = sinon.stub(notesService, 'get').resolves(note);
    const req = fakeRequest({ user: { id: userId }, params: { id: noteId } });
    const res = fakeResponse<NoteResponse>();

    return notesController.get(asRequest(req), asResponse(res), asNext(next)).then(() => {
      expect(get.calledWith(userId, noteId)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.equal({ note });
    });
  });

  it('get passes the 404 from the service on to next', () => {
    const notFound = new AppError('Note not found', 404);
    sinon.stub(notesService, 'get').rejects(notFound);
    const req = fakeRequest({ user: { id: userId }, params: { id: noteId } });

    return notesController.get(asRequest(req), asResponse(fakeResponse<NoteResponse>()), asNext(next)).then(() => {
      expect(next.calledWith(notFound)).to.equal(true);
    });
  });

  it('update validates the body and responds with the updated note', () => {
    const update = sinon.stub(notesService, 'update').resolves(note);
    const req = fakeRequest({ user: { id: userId }, params: { id: noteId }, body: { title: 'Shopping', content: '' } });
    const res = fakeResponse<NoteResponse>();

    return notesController.update(asRequest(req), asResponse(res), asNext(next)).then(() => {
      expect(update.firstCall.args).to.deep.equal([userId, noteId, { title: 'Shopping', content: '' }]);
      expect(res.json.firstCall.args[0]).to.deep.equal({ note });
    });
  });

  it('remove responds 204 with no body', () => {
    const remove = sinon.stub(notesService, 'remove').resolves();
    const req = fakeRequest({ user: { id: userId }, params: { id: noteId } });
    const res = fakeResponse<unknown>();

    return notesController.remove(asRequest(req), asResponse(res), asNext(next)).then(() => {
      expect(remove.calledWith(userId, noteId)).to.equal(true);
      expect(res.status.calledWith(204)).to.equal(true);
      expect(res.end.calledOnce).to.equal(true);
    });
  });

  it('passes a 401 to next when there is no user on the request', () => {
    const list = sinon.stub(notesService, 'list');

    return notesController.list(asRequest(fakeRequest()), asResponse(fakeResponse<NotesResponse>()), asNext(next)).then(() => {
      expect((next.firstCall.args[0] as AppError).status).to.equal(401);
      expect(list.called).to.equal(false);
    });
  });
});
