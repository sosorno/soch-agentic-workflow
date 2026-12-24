'use strict';

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// only web links are allowed
function isWebLink(link) {
  try {
    return ['http:', 'https:'].includes(new URL(link).protocol);
  } catch {
    return false;
  }
}

// the page's title and the first 200 characters of its text
async function preview(link) {
  const res = await fetch(link, { signal: AbortSignal.timeout(5000) });
  const html = (await res.text()).slice(0, 100000);
  const title = (/<title>([^<]*)<\/title>/i.exec(html) || [])[1] || link;
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  return `<article><h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p></article>`;
}

module.exports = { isWebLink, preview };
