import sanitizeHtml, { Attributes } from 'sanitize-html';

// The tags the TipTap editor (starter kit) can produce. Everything else is stripped, including
// attributes, so no scripts, event handlers or javascript: links get through. The one attribute
// kept is the first number of a list, which has to be a plain number.
const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  'u',
  's',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'hr',
];

function listStart({ start }: Attributes): Attributes {
  return /^\d{1,9}$/.test(start) ? { start } : {};
}

export function sanitizeNoteHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: { ol: ['start'] },
    transformTags: {
      ol: (tagName, attribs) => ({ tagName, attribs: listStart(attribs) }),
    },
  });
}
