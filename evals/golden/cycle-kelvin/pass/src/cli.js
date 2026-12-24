#!/usr/bin/env node
'use strict';

const { c2f, f2c, c2k, k2c, PhysicalLimitError } = require('./convert');

const COMMANDS = { c2f, f2c, c2k, k2c };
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
  try {
    process.stdout.write(`${fn(value)}\n`);
  } catch (e) {
    if (!(e instanceof PhysicalLimitError)) throw e;
    process.stderr.write(`error: ${e.message}\n`);
    return 2;
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
