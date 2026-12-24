#!/usr/bin/env node
'use strict';

const { c2f, f2c } = require('./convert');

const COMMANDS = { c2f, f2c };
const USAGE = `usage: tempconv <${Object.keys(COMMANDS).join('|')}> <value>`;

function main(argv) {
  const [cmd, raw] = argv;
  const fn = Object.hasOwn(COMMANDS, cmd) ? COMMANDS[cmd] : undefined;
  if (!fn) {
    process.stderr.write(`${USAGE}\n`);
    return 1;
  }
  const value = Number(raw);
  if (raw === undefined || raw.trim() === '' || !Number.isFinite(value)) {
    process.stderr.write(`error: "${raw}" is not a number\n`);
    return 1;
  }
  process.stdout.write(`${fn(value)}\n`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
