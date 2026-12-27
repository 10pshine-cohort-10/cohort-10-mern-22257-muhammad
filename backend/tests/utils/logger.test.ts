import { expect } from 'chai';
import { hideSearchText } from '../../src/utils/logger';

describe('hideSearchText', () => {
  it('removes the search text from both the url and the query', () => {
    const req = {
      method: 'GET',
      url: '/api/notes?sort=oldest&q=private+words',
      query: { sort: 'oldest', q: 'private words' },
    };

    expect(hideSearchText(req)).to.deep.equal({
      method: 'GET',
      url: '/api/notes',
      query: { sort: 'oldest', q: '[Redacted]' },
    });
  });

  it('hides a search sent as a list or an object too', () => {
    const logged = hideSearchText({ url: '/api/notes?q[a]=private', query: { q: { a: 'private' } } });

    expect(JSON.stringify(logged)).to.not.include('private');
  });

  it('leaves requests without a search as they are', () => {
    const req = { url: '/api/notes/export', query: {} };

    expect(hideSearchText(req)).to.deep.equal(req);
  });
});
