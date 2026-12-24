#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { wordCount, topWords, lineCount } = require('./words');

const USAGE = 'usage: wordstat count <file> | wordstat top <file> <n> | wordstat lines <file>';

function main(argv) {
  const [cmd, file, n] = argv;
  if (cmd === 'count' && file) {
    process.stdout.write(`${wordCount(fs.readFileSync(file, 'utf8'))}\n`);
    return 0;
  }
  if (cmd === 'top' && file && /^\d+$/.test(n || '')) {
    for (const [word, count] of topWords(fs.readFileSync(file, 'utf8'), Number(n))) process.stdout.write(`${word} ${count}\n`);
    return 0;
  }
  if (cmd === 'lines' && file) {
    process.stdout.write(`${lineCount(fs.readFileSync(file, 'utf8'))}\n`);
    return 0;
  }
  process.stderr.write(`${USAGE}\n`);
  return 1;
}

process.exitCode = main(process.argv.slice(2));
