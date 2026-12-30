import { expect } from 'chai';
import { htmlTextPattern, plainTextPattern } from '../../src/utils/searchPattern';

describe('plainTextPattern', () => {
  it('ignores case', () => {
    expect(plainTextPattern('milk').test('Buy MILK today')).to.equal(true);
  });

  it('treats regex characters as plain text', () => {
    expect(plainTextPattern('a.c').test('abc')).to.equal(false);
    expect(plainTextPattern('(50%) [x]*').test('Sale (50%) [x]*')).to.equal(true);
  });
});

describe('htmlTextPattern', () => {
  it('finds text that is split by formatting', () => {
    expect(htmlTextPattern('milk and eggs').test('<p>milk and <strong>eggs</strong></p>')).to.equal(true);
    expect(htmlTextPattern('milkshake').test('<p><em>milk</em>shake</p>')).to.equal(true);
  });

  it('finds text that runs over two lines, but does not glue words together', () => {
    const html = '<ul><li><p>milk</p></li><li><p>eggs</p></li></ul>';

    expect(htmlTextPattern('milk eggs').test(html)).to.equal(true);
    expect(htmlTextPattern('milkeggs').test(html)).to.equal(false);
  });

  it('does not match the tags themselves', () => {
    const html = '<p>one <strong>two</strong></p><blockquote><p>three</p></blockquote>';

    expect(htmlTextPattern('strong').test(html)).to.equal(false);
    expect(htmlTextPattern('p').test(html)).to.equal(false);
    expect(htmlTextPattern('quote').test(html)).to.equal(false);
  });

  it('does not match the first number of a list, which is stored in its tag', () => {
    const html = '<p>Steps</p><ol start="5"><li><p>mix</p></li></ol>';

    expect(htmlTextPattern('5').test(html)).to.equal(false);
    expect(htmlTextPattern('start').test(html)).to.equal(false);
    expect(htmlTextPattern('steps mix').test(html)).to.equal(true);
  });

  it('does not see a space where only the formatting changes', () => {
    expect(htmlTextPattern('one two').test('<p>one<strong>two</strong></p>')).to.equal(false);
    expect(htmlTextPattern('one two').test('<p>one<strong> two</strong></p>')).to.equal(true);
    expect(htmlTextPattern('one two').test('<p><strong>one</strong> <em>two</em></p>')).to.equal(true);
    expect(htmlTextPattern('one two').test('<p><strong>one</strong></p><p><em>two</em></p>')).to.equal(true);
  });

  it('finds characters that are stored as entities', () => {
    expect(htmlTextPattern('Tom & Jerry').test('<p>Tom &amp; Jerry</p>')).to.equal(true);
    expect(htmlTextPattern('a < b').test('<p>a &lt; b</p>')).to.equal(true);
    expect(htmlTextPattern('&').test('<p>Tom &amp; Jerry</p>')).to.equal(true);
  });

  it('does not match the letters of an entity', () => {
    const html = '<p>Tom &amp; Jerry &lt;3 &gt;</p>';

    ['amp', 'mp;', 'p', ';', 'lt', 'gt', 't;3'].forEach((search) => {
      expect(htmlTextPattern(search).test(html), search).to.equal(false);
    });
    expect(htmlTextPattern('amp').test('<p>R&amp;D amplifier</p>')).to.equal(true);
    expect(htmlTextPattern('amp').test('<p>typed as &amp;amp;</p>')).to.equal(true);
    expect(htmlTextPattern('D').test('<p>R&amp;D</p>')).to.equal(true);
  });

  it('treats regex characters as plain text', () => {
    expect(htmlTextPattern('.*').test('<p>anything</p>')).to.equal(false);
  });
});
