// Closing block tags and <br> become spaces, so "<p>one</p><p>two</p>" reads "one two"
// instead of "onetwo"
const BLOCK_BREAK = /<\/(p|h[1-6]|li|blockquote|pre)>|<br\s*\/?>/gi;

// Plain text for the note previews. DOMParser builds an inert document (no scripts run,
// no images load), and textContent also decodes entities like &amp;.
export function stripHtml(html: string): string {
  const withBreaks = html.replace(BLOCK_BREAK, ' ');
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? '';
  return text.replace(/\s+/g, ' ').trim();
}
