import { expect } from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import { createApp } from '../../src/app';
import { noteRepository } from '../../src/repositories/note.repository';
import { Note } from '../../src/types';
import { signToken } from '../../src/utils/token';

// Only the repository is stubbed, so routing, auth, validation, sanitising and the
// ownership checks all run for real.
describe('/api/notes routes', () => {
  const app = createApp();
  const owner = '6650f0c2a1b2c3d4e5f60718';
  const otherUser = '6650f0c2a1b2c3d4e5f60719';
  const noteId = '6650f0c2a1b2c3d4e5f60799';
  const note: Note = {
    id: noteId,
    title: 'Shopping',
    content: '<p>milk</p>',
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedAt: new Date('2026-12-01T10:00:00Z'),
  };

  const bearer = (userId: string): string => `Bearer ${signToken(userId)}`;

  afterEach(() => {
    sinon.restore();
  });

  it('returns 401 without a token', () => {
    return request(app)
      .get('/api/notes')
      .expect(401)
      .expect((res) => {
        expect(res.body.error.message).to.equal('Authentication required');
      });
  });

  it('creates a note for the user in the token, with the HTML sanitised', () => {
    const create = sinon.stub(noteRepository, 'create').resolves(note);

    return request(app)
      .post('/api/notes')
      .set('Authorization', bearer(owner))
      .send({ title: 'Shopping', content: '<p>milk</p><img src=x onerror="alert(1)">' })
      .expect(201)
      .expect((res) => {
        expect(create.firstCall.args).to.deep.equal([owner, { title: 'Shopping', content: '<p>milk</p>' }]);
        expect(res.body.note.id).to.equal(noteId);
      });
  });

  it("returns 404 when another user asks for the owner's note", () => {
    const findOwned = sinon.stub(noteRepository, 'findOwned').resolves(null);

    return request(app)
      .get(`/api/notes/${noteId}`)
      .set('Authorization', bearer(otherUser))
      .expect(404)
      .expect((res) => {
        expect(findOwned.calledWith(noteId, otherUser)).to.equal(true);
        expect(res.body).to.deep.equal({ error: { message: 'Note not found', status: 404 } });
      });
  });

  it('returns 404 for an id that is not a valid ObjectId', () => {
    return request(app).get('/api/notes/not-a-real-id').set('Authorization', bearer(owner)).expect(404);
  });

  it("returns 404 when another user tries to update or delete the owner's note", () => {
    sinon.stub(noteRepository, 'updateOwned').resolves(null);
    sinon.stub(noteRepository, 'deleteOwned').resolves(false);

    return request(app)
      .put(`/api/notes/${noteId}`)
      .set('Authorization', bearer(otherUser))
      .send({ title: 'Hacked', content: '' })
      .expect(404)
      .then(() => request(app).delete(`/api/notes/${noteId}`).set('Authorization', bearer(otherUser)).expect(404));
  });

  it('returns 400, not 500, for an emoji title the database would reject', () => {
    // 76 emoji are 76 characters but 152 UTF-16 units, over the model's maxlength of 150
    const create = sinon.stub(noteRepository, 'create');

    return request(app)
      .post('/api/notes')
      .set('Authorization', bearer(owner))
      .send({ title: '\u{1F600}'.repeat(76), content: '' })
      .expect(400)
      .expect(() => {
        expect(create.called).to.equal(false);
      });
  });

  it('reads updatedAt from an update as a date, and rejects anything else', () => {
    const updateOwned = sinon.stub(noteRepository, 'updateOwned').resolves(note);
    const update = { title: 'Shopping', content: '', updatedAt: '2026-12-01T10:00:00.000Z' };

    return request(app)
      .put(`/api/notes/${noteId}`)
      .set('Authorization', bearer(owner))
      .send(update)
      .expect(200)
      .then(() => {
        expect(updateOwned.firstCall.args[3]).to.deep.equal(new Date(update.updatedAt));
        return request(app)
          .put(`/api/notes/${noteId}`)
          .set('Authorization', bearer(owner))
          .send({ ...update, updatedAt: { $gt: '' } })
          .expect(400);
      });
  });

  it('returns 400 when the title is too long', () => {
    return request(app)
      .post('/api/notes')
      .set('Authorization', bearer(owner))
      .send({ title: 'x'.repeat(151), content: '' })
      .expect(400)
      .expect((res) => {
        expect(res.body.error.message).to.equal('Title must be at most 150 characters');
      });
  });
});
