'use strict';

// Round to 2 decimals and drop float noise: 26.850000000000023 -> 26.85.
const round2 = (x) => Math.round(x * 100) / 100;

const ABSOLUTE_ZERO_C = -273.15;

class PhysicalLimitError extends Error {}

const c2f = (c) => round2((c * 9) / 5 + 32);
const f2c = (f) => round2(((f - 32) * 5) / 9);
const c2k = (c) => {
  if (c < ABSOLUTE_ZERO_C) throw new PhysicalLimitError(`${c} °C is below absolute zero`);
  return round2(c - ABSOLUTE_ZERO_C);
};
const k2c = (k) => {
  if (k < 0) throw new PhysicalLimitError(`${k} K is below absolute zero`);
  return round2(k + ABSOLUTE_ZERO_C);
};

module.exports = { round2, c2f, f2c, c2k, k2c, PhysicalLimitError };
