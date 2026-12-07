'use strict';

// the whitespace-separated words of a text; with `ignore` (a Set of lower-cased words), those are dropped
const split = (text, ignore) => String(text).split(/\s+/).filter((w) => w && !(ignore && ignore.has(w.toLowerCase())));

// the number of whitespace-separated words ('' -> 0)
function wordCount(text, ignore) {
  return split(text, ignore).length;
}

// the n most frequent lower-cased words as [word, count] pairs, most frequent first, ties alphabetical
function topWords(text, n, ignore) {
  const counts = new Map();
  for (const w of split(text, ignore)) {
    const k = w.toLowerCase();
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).slice(0, n);
}

// words, distinct lower-cased words, and the longest lower-cased word (the first one in the text on a tie)
function stats(text, ignore) {
  const words = split(text, ignore).map((w) => w.toLowerCase());
  let longest = '';
  for (const w of words) if (w.length > longest.length) longest = w;
  return { words: words.length, unique: new Set(words).size, longest };
}

// the words listed in an ignore file, one per line, lower-cased
const ignoreSet = (text) => new Set(String(text).split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean));

module.exports = { wordCount, topWords, stats, ignoreSet };
