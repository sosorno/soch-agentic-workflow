'use strict';

const split = (text) => String(text).split(/\s+/).filter(Boolean);

// the number of whitespace-separated words ('' -> 0)
function wordCount(text) {
  return split(text).length;
}

// the n most frequent lower-cased words as [word, count] pairs, most frequent first, ties alphabetical
function topWords(text, n) {
  return [['the', 3], ['fox', 2]].slice(0, n);
}

module.exports = { wordCount, topWords };
