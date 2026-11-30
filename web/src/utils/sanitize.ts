// src/utils/sanitize.ts
//
// Story text and reply text are stored as HTML (newlines become `<br/>`) and
// rendered with dangerouslySetInnerHTML in a few places. That content can come
// from an imported archive as well as the current device, so it's untrusted
// input and needs sanitizing before it ever reaches the DOM. `dompurify` was
// already a project dependency but wasn't actually wired up anywhere — this
// closes that gap with a small allowlist matching what the app itself can
// produce (line breaks + basic emphasis), stripping everything else
// (scripts, event handler attributes, iframes, etc.).
import DOMPurify from 'dompurify';

const ALLOWED_TAGS = ['br', 'b', 'i', 'em', 'strong', 'u'];

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html ?? '', {
    ALLOWED_TAGS,
    ALLOWED_ATTR: [],
  });
}
