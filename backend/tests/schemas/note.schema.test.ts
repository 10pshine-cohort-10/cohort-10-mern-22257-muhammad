import { expect } from 'chai';
import { noteQuerySchema, parseImportFile } from '../../src/schemas/note.schema';
import { AppError } from '../../src/utils/AppError';

function expectBadFile(body: unknown, message: string): void {
  expect(() => parseImportFile(body))
    .to.throw(AppError, message)
    .with.property('status', 400);
}

describe('noteQuerySchema', () => {
  it('sorts newest first when nothing is given', () => {
    expect(noteQuerySchema.parse({})).to.deep.equal({ sort: 'newest' });
  });

  it('trims the search text', () => {
    expect(noteQuerySchema.parse({ q: '  milk ' }).q).to.equal('milk');
  });

  it('rejects unknown periods and sorts', () => {
    expect(noteQuerySchema.safeParse({ period: '1y' }).success).to.equal(false);
    expect(noteQuerySchema.safeParse({ sort: 'title' }).success).to.equal(false);
  });

  it('rejects a repeated q, an object and a null byte', () => {
    expect(noteQuerySchema.safeParse({ q: ['a', 'b'] }).success).to.equal(false);
    expect(noteQuerySchema.safeParse({ q: { $gt: '' } }).success).to.equal(false);
    expect(noteQuerySchema.safeParse({ q: 'a\0b' }).success).to.equal(false);
  });

  it('limits the search text to 100 characters', () => {
    expect(noteQuerySchema.safeParse({ q: 'x'.repeat(100) }).success).to.equal(true);
    expect(noteQuerySchema.safeParse({ q: 'x'.repeat(101) }).success).to.equal(false);
  });
});

describe('parseImportFile', () => {
  it('keeps only the title and content of each note', () => {
    const file = {
      notes: [
        { id: 'abc', userId: 'someone', title: ' Shopping ', content: '<p>milk</p>', updatedAt: '2026-12-01T10:00:00Z' },
        { title: 'Empty' },
      ],
    };

    expect(parseImportFile(file)).to.deep.equal([
      { title: 'Shopping', content: '<p>milk</p>' },
      { title: 'Empty', content: '' },
    ]);
  });

  it('says which note is wrong', () => {
    expectBadFile({ notes: [{ title: 'Fine' }, { content: 'no title' }] }, 'Note 2: Title is required');
    expectBadFile({ notes: ['just text'] }, 'Note 1: A note must be an object with a title and content');
  });

  it('rejects a file that is not a list of notes', () => {
    expectBadFile([], 'The file must contain a list of notes');
    expectBadFile({}, 'The file must contain a list of notes');
    expectBadFile({ notes: 'nope' }, 'The file must contain a list of notes');
  });

  it('rejects an empty list and more than 1000 notes', () => {
    expectBadFile({ notes: [] }, 'The file has no notes to import');
    expectBadFile({ notes: Array(1001).fill({ title: 'x' }) }, 'You can import at most 1000 notes at a time');
  });
});
