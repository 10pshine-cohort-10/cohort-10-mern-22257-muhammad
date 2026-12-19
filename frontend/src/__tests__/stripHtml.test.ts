import { stripHtml } from '../utils/stripHtml';

describe('stripHtml', () => {
  it('removes tags and keeps the text', () => {
    expect(stripHtml('<p>Milk and <strong>eggs</strong></p>')).toBe('Milk and eggs');
  });

  it('puts a space between blocks so words do not run together', () => {
    expect(stripHtml('<h1>Title</h1><p>one</p><ul><li>two</li><li>three</li></ul>')).toBe('Title one two three');
    expect(stripHtml('<p>line<br>break</p>')).toBe('line break');
  });

  it('decodes entities', () => {
    expect(stripHtml('<p>Tom &amp; Jerry &lt;3</p>')).toBe('Tom & Jerry <3');
  });

  it('returns an empty string for empty content', () => {
    expect(stripHtml('')).toBe('');
    expect(stripHtml('<p></p>')).toBe('');
  });

  it('only returns text for markup that looks like a script', () => {
    expect(stripHtml('<p>hi</p><img src="x" onerror="alert(1)"><script>alert(2)</script>')).toBe('hi alert(2)');
  });
});
