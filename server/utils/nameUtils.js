/**
 * Name utility helpers — server-side.
 * Mirrors client/src/utils/nameUtils.js with additional server-only helpers.
 */

/**
 * Get the longest name from an array of name strings.
 * @param {string[]} names
 * @returns {string}
 */
function getLongest(names) {
  if (!names || names.length === 0) return '';
  return names.reduce((a, b) => (a.length >= b.length ? a : b));
}

/**
 * Get the shortest name from an array of name strings.
 * @param {string[]} names
 * @returns {string}
 */
function getShortest(names) {
  if (!names || names.length === 0) return '';
  return names.reduce((a, b) => (a.length <= b.length ? a : b));
}

/**
 * Get the median-length name from an array of name strings.
 * @param {string[]} names
 * @returns {string}
 */
function getMedian(names) {
  if (!names || names.length === 0) return '';
  const sorted = [...names].sort((a, b) => a.length - b.length);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Wrap a name into at most 2 lines by splitting at the midpoint of words.
 * Longest word goes last (on the second line).
 *
 * @param {string} name
 * @param {number} [maxCharsPerLine=30]
 * @returns {string} name with '\n' inserted at the best split point
 */
function wrapName(name, maxCharsPerLine = 30) {
  const words = name.trim().split(/\s+/);
  if (words.length <= 1) return name;

  // Try to split so both lines are under maxCharsPerLine
  for (let i = 1; i < words.length; i++) {
    const line1 = words.slice(0, i).join(' ');
    const line2 = words.slice(i).join(' ');
    if (line1.length <= maxCharsPerLine && line2.length <= maxCharsPerLine) {
      return `${line1}\n${line2}`;
    }
  }

  // Fallback: split at midpoint
  const mid = Math.ceil(words.length / 2);
  return `${words.slice(0, mid).join(' ')}\n${words.slice(mid).join(' ')}`;
}

/**
 * Truncate a full name to "First Lastname".
 * Handles single-word names gracefully.
 *
 * @param {string} name
 * @returns {string}
 */
function truncateName(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

module.exports = { getLongest, getShortest, getMedian, wrapName, truncateName };
