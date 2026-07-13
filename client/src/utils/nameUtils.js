/**
 * Name utility helpers for Genzis Certificate Engine.
 * Used by the Preview Carousel to select representative participants.
 */

/**
 * Get the participant with the longest full_name.
 *
 * @param {Array<{full_name: string}>} participants
 * @returns {{full_name: string} | null}
 */
export function getLongestName(participants) {
  if (!participants || participants.length === 0) return null;
  return participants.reduce((longest, p) =>
    (p.full_name || '').length > (longest.full_name || '').length ? p : longest
  );
}

/**
 * Get the participant with the shortest full_name.
 *
 * @param {Array<{full_name: string}>} participants
 * @returns {{full_name: string} | null}
 */
export function getShortestName(participants) {
  if (!participants || participants.length === 0) return null;
  return participants.reduce((shortest, p) =>
    (p.full_name || '').length < (shortest.full_name || '').length ? p : shortest
  );
}

/**
 * Get the participant whose full_name length is closest to the median.
 *
 * @param {Array<{full_name: string}>} participants
 * @returns {{full_name: string} | null}
 */
export function getMedianName(participants) {
  if (!participants || participants.length === 0) return null;
  if (participants.length === 1) return participants[0];

  const sorted = [...participants].sort(
    (a, b) => (a.full_name || '').length - (b.full_name || '').length
  );

  const midIndex = Math.floor(sorted.length / 2);
  return sorted[midIndex];
}
