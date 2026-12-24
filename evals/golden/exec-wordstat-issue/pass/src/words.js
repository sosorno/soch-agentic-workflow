'use strict';

const split = (text) => String(text).split(/\s+/).filter(Boolean);

// the number of whitespace-separated words ('' -> 0)
function wordCount(text) {
  return split(text).length;
}

// the n most frequent lower-cased words as [word, count] pairs, most frequent first, ties alphabetical
function topWords(text, n) {
  const counts = new Map();
  for (const w of split(text)) {
    const k = w.toLowerCase();
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(0, n);
}

// the number of lines that are not blank
function lineCount(text) {
  return String(text).split(/\r?\n/).filter((l) => l.trim()).length;
}

module.exports = { wordCount, topWords, lineCount };
