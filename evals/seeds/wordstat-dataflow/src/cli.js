#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { wordCount, topWords } = require('./words');

const USAGE = 'usage: wordstat count <file> | wordstat top <file> <n>';

function main(argv) {
  const [cmd, file, n] = argv;
  if (cmd === 'count' && file) {
    const [firstLine] = fs.readFileSync(file, 'utf8').split('\n');
    process.stdout.write(`${wordCount(firstLine)}\n`);
    return 0;
  }
  if (cmd === 'top' && file && /^\d+$/.test(n || '')) {
    for (const [word, count] of topWords(fs.readFileSync(file, 'utf8'), Number(n))) process.stdout.write(`${word} ${count}\n`);
    return 0;
  }
  process.stderr.write(`${USAGE}\n`);
  return 1;
}

process.exitCode = main(process.argv.slice(2));
