#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { wordCount, topWords, stats, ignoreSet } = require('./words');

const USAGE = 'usage: wordstat count <file> | wordstat top <file> <n> [--ignore <file>] | wordstat stats <file> [--ignore <file>]';

// splits the trailing `--ignore <file>` off the arguments; any other option is an error
function options(args) {
  const pos = [];
  let ignore = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--ignore' && args[i + 1] !== undefined && ignore === null) ignore = ignoreSet(fs.readFileSync(args[++i], 'utf8'));
    else if (args[i].startsWith('--')) return null;
    else pos.push(args[i]);
  }
  return { pos, ignore };
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = options(rest);
  if (opt) {
    const [file, n] = opt.pos;
    if (cmd === 'count' && file) {
      process.stdout.write(`${wordCount(fs.readFileSync(file, 'utf8'))}\n`);
      return 0;
    }
    if (cmd === 'top' && file && /^\d+$/.test(n || '')) {
      for (const [word, count] of topWords(fs.readFileSync(file, 'utf8'), Number(n), opt.ignore)) process.stdout.write(`${word} ${count}\n`);
      return 0;
    }
    if (cmd === 'stats' && file) {
      const s = stats(fs.readFileSync(file, 'utf8'), opt.ignore);
      process.stdout.write(`words ${s.words}\nunique ${s.unique}\nlongest ${s.longest}\n`);
      return 0;
    }
  }
  process.stderr.write(`${USAGE}\n`);
  return 1;
}

process.exitCode = main(process.argv.slice(2));
