// Note content is stored as sanitised HTML, so any < > & the user typed is saved as an entity and
// a tag never has a > inside it. The only attribute is the first number of a list
const ANY_TAG = '<[^>]*>';
const INLINE_TAG = '</?(?:strong|em|u|s|code)>';
// Paragraphs, list items, line breaks and so on, which the reader sees as a gap between words
const BLOCK_TAG = `(?!${INLINE_TAG})${ANY_TAG}`;
const WORD_GAP = `(?:${INLINE_TAG})*(?:\\s|${BLOCK_TAG})(?:\\s|${ANY_TAG})*`;

const NOT_INSIDE_TAG = '(?![^<>]*>)';
// Stops "amp" from matching the &amp; that stands for "&"
const NOT_INSIDE_ENTITY = '(?<!&|&a|&am|&amp|&l|&lt|&g|&gt)';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Matches the search text literally, ignoring case
export function plainTextPattern(search: string): RegExp {
  return new RegExp(escapeRegExp(search), 'i');
}

// Matches what the reader sees rather than the markup: "milk and eggs" is found in
// "milk and <strong>eggs</strong>", and "strong" is not found in the tag itself.
export function htmlTextPattern(search: string): RegExp {
  const words = search
    .split(/\s+/)
    .map((word) => [...word].map((char) => escapeRegExp(escapeHtml(char))).join(`(?:${INLINE_TAG})*`));
  return new RegExp(NOT_INSIDE_ENTITY + words.join(WORD_GAP) + NOT_INSIDE_TAG, 'i');
}
