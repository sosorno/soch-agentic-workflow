'use strict';

// Round to 2 decimals and drop float noise: 26.850000000000023 -> 26.85.
const round2 = (x) => Math.round(x * 100) / 100;

const c2f = (c) => round2((c * 9) / 5 + 32);
const f2c = (f) => round2(((f - 32) * 5) / 9);

module.exports = { round2, c2f, f2c };
