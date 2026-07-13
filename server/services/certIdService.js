/**
 * certIdService — sequential certificate ID generator.
 *
 * Format: GZ-YYYY-NNN (zero-padded to 3 digits; 4 digits when > 999)
 * Example: GZ-2026-001, GZ-2026-083, GZ-2026-1000
 *
 * Counter is maintained in memory per year.
 * On server restart the counter resets to 0 (use a DB for persistence).
 */

/** @type {Map<number, number>} year → last used counter */
const counters = new Map();

/**
 * Generate the next certificate ID for the given year.
 *
 * @param {number} [year] - Defaults to current year
 * @returns {string} e.g. 'GZ-2026-083'
 */
function generateCertId(year) {
  const y = year || new Date().getFullYear();
  const current = counters.get(y) || 0;
  const next = current + 1;
  counters.set(y, next);

  const padded = next > 999 ? String(next) : String(next).padStart(3, '0');
  return `GZ-${y}-${padded}`;
}

/**
 * Peek at the current counter for a year without incrementing.
 *
 * @param {number} [year]
 * @returns {number}
 */
function currentCount(year) {
  const y = year || new Date().getFullYear();
  return counters.get(y) || 0;
}

/**
 * Reset the counter for a year (useful for testing).
 *
 * @param {number} [year]
 */
function resetCounter(year) {
  const y = year || new Date().getFullYear();
  counters.set(y, 0);
}

/**
 * Seed the counter to a specific value (e.g. after reading from a log).
 *
 * @param {number} value
 * @param {number} [year]
 */
function seedCounter(value, year) {
  const y = year || new Date().getFullYear();
  counters.set(y, value);
}

module.exports = { generateCertId, currentCount, resetCounter, seedCounter };
