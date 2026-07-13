/**
 * textFittingService — server-side text fitting (mirrors client useTextFitting hook).
 *
 * Uses a character-width heuristic since we don't have a browser canvas.
 * Heuristic: estimatedWidth = charCount * fontSize * 0.6
 * This is a reasonable approximation for proportional fonts like Inter/Montserrat.
 *
 * Rules:
 *   A: Shrink font from maxFontSize (48) to minFontSize (36) until text fits boxWidth
 *   B: Wrap to 2 lines; if still overflows, truncate to First + Last
 *   C: Always centre (return x = pageWidth / 2)
 */

const { wrapName, truncateName } = require('../utils/nameUtils');

// Per-font width multipliers (empirically tuned)
const FONT_WIDTH_MULTIPLIERS = {
  Inter: 0.58,
  Montserrat: 0.62,
  'Playfair Display': 0.60,
};

/**
 * Estimate the rendered width of a text string.
 *
 * @param {string} text
 * @param {number} fontSize
 * @param {string} [fontFamily='Inter']
 * @param {boolean} [bold=false]
 * @returns {number} estimated width in points/pixels
 */
function estimateWidth(text, fontSize, fontFamily = 'Inter', bold = false) {
  const multiplier = FONT_WIDTH_MULTIPLIERS[fontFamily] || 0.6;
  const boldBonus = bold ? 1.08 : 1.0;
  return text.length * fontSize * multiplier * boldBonus;
}

/**
 * Apply text fitting rules to a name.
 *
 * @param {string} name - Participant name
 * @param {{ width: number, height: number }} boundingBox - Token bounding box in canvas coords
 * @param {Object} [fontConfig]
 * @param {string} [fontConfig.fontFamily='Inter']
 * @param {boolean} [fontConfig.bold=false]
 * @param {number} [fontConfig.maxFontSize=48]
 * @param {number} [fontConfig.minFontSize=36]
 * @param {number} [fontConfig.hardMinFontSize=28]
 * @returns {{ fontSize: number, displayText: string, wrapped: boolean, truncated: boolean }}
 */
function applyFittingRules(name, boundingBox, fontConfig = {}) {
  const {
    fontFamily = 'Inter',
    bold = false,
    maxFontSize = 48,
    minFontSize = 36,
    hardMinFontSize = 28,
  } = fontConfig;

  const boxWidth = boundingBox?.width || 400;

  if (!name) {
    return { fontSize: maxFontSize, displayText: '', wrapped: false, truncated: false };
  }

  // ── Rule A: shrink from maxFontSize to minFontSize ──────────────────────
  for (let size = maxFontSize; size >= minFontSize; size--) {
    const w = estimateWidth(name, size, fontFamily, bold);
    if (w <= boxWidth) {
      return { fontSize: size, displayText: name, wrapped: false, truncated: false };
    }
  }

  // ── Rule B: wrap to 2 lines ─────────────────────────────────────────────
  const wrapped = wrapName(name);
  const lines = wrapped.split('\n');
  const maxLineWidth = Math.max(
    ...lines.map((l) => estimateWidth(l, hardMinFontSize, fontFamily, bold))
  );

  if (maxLineWidth <= boxWidth) {
    return { fontSize: hardMinFontSize, displayText: wrapped, wrapped: true, truncated: false };
  }

  // ── Rule B fallback: truncate to First + Last ───────────────────────────
  const truncated = truncateName(name);
  return { fontSize: hardMinFontSize, displayText: truncated, wrapped: false, truncated: true };
}

module.exports = { applyFittingRules, estimateWidth };
