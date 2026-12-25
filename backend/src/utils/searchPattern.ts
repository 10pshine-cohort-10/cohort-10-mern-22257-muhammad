// Note content is stored as sanitised HTML, so tags never have attributes and any < > & the
// user typed is saved as an entity
const ANY_TAG = '<[^>]*>';
const INLINE_TAG = '</?(?:strong|em|u|s|code)>';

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
  const notInsideTag = '(?![^<>]*>)';
  return new RegExp(words.join(`(?:\\s|${ANY_TAG})+`) + notInsideTag, 'i');
}
