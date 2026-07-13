import { useCallback } from 'react';

/**
 * useTextFitting — client-side text fitting hook.
 *
 * Implements Rules A, B, C for fitting participant names into a bounding box.
 *
 * Rule A: Shrink font from maxFontSize (48) down to minFontSize (36) in 1px steps
 *         until the text fits the bounding box width.
 * Rule B: If still overflowing at minFontSize, wrap to 2 lines; if wrapping still
 *         overflows, truncate to "First Lastname".
 * Rule C: Always return centred x = canvasWidth / 2.
 *
 * @returns {{ fitText: (params) => FitResult }}
 */
export function useTextFitting() {
  /**
   * Measure text width using an off-screen canvas 2D context.
   *
   * @param {string} text
   * @param {number} fontSize
   * @param {string} fontFamily
   * @param {boolean} bold
   * @returns {number} width in pixels
   */
  const measureText = useCallback((text, fontSize, fontFamily = 'Inter', bold = false) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const weight = bold ? 'bold' : 'normal';
    ctx.font = `${weight} ${fontSize}px "${fontFamily}", sans-serif`;
    return ctx.measureText(text).width;
  }, []);

  /**
   * Truncate a full name to "First Lastname".
   * Handles single-word names gracefully.
   *
   * @param {string} name
   * @returns {string}
   */
  const truncateName = useCallback((name) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length <= 2) return name;
    return `${parts[0]} ${parts[parts.length - 1]}`;
  }, []);

  /**
   * Wrap a name into at most 2 lines by splitting at the midpoint of words.
   *
   * @param {string} name
   * @returns {string} name with '\n' inserted at the best split point
   */
  const wrapName = useCallback((name) => {
    const words = name.trim().split(/\s+/);
    if (words.length <= 1) return name;

    const mid = Math.ceil(words.length / 2);
    const line1 = words.slice(0, mid).join(' ');
    const line2 = words.slice(mid).join(' ');
    return `${line1}\n${line2}`;
  }, []);

  /**
   * Apply text fitting rules to a name given a bounding box and font config.
   *
   * @param {Object} params
   * @param {string} params.text - The text to fit (e.g. participant name)
   * @param {number} params.boxWidth - Bounding box width in canvas pixels
   * @param {number} params.boxHeight - Bounding box height in canvas pixels
   * @param {number} params.canvasWidth - Full canvas width (for Rule C)
   * @param {number} params.y - Y position of the text box
   * @param {string} [params.fontFamily='Inter']
   * @param {boolean} [params.bold=false]
   * @param {number} [params.maxFontSize=48]
   * @param {number} [params.minFontSize=36]
   * @param {number} [params.hardMinFontSize=28]
   * @returns {{ fittedFontSize: number, displayText: string, x: number, y: number, wrapped: boolean, truncated: boolean }}
   */
  const fitText = useCallback(
    ({
      text,
      boxWidth,
      boxHeight,
      canvasWidth,
      y,
      fontFamily = 'Inter',
      bold = false,
      maxFontSize = 48,
      minFontSize = 36,
      hardMinFontSize = 28,
    }) => {
      if (!text) {
        return {
          fittedFontSize: maxFontSize,
          displayText: '',
          x: canvasWidth / 2,
          y,
          wrapped: false,
          truncated: false,
        };
      }

      // ── Rule A: shrink from maxFontSize to minFontSize ──────────────────
      let fontSize = maxFontSize;
      let fits = false;

      for (let size = maxFontSize; size >= minFontSize; size--) {
        const w = measureText(text, size, fontFamily, bold);
        if (w <= boxWidth) {
          fontSize = size;
          fits = true;
          break;
        }
      }

      if (fits) {
        return {
          fittedFontSize: fontSize,
          displayText: text,
          x: canvasWidth / 2,
          y,
          wrapped: false,
          truncated: false,
        };
      }

      // ── Rule B: wrap to 2 lines ─────────────────────────────────────────
      const wrapped = wrapName(text);
      const lines = wrapped.split('\n');
      const maxLineWidth = Math.max(
        ...lines.map((l) => measureText(l, hardMinFontSize, fontFamily, bold))
      );

      if (maxLineWidth <= boxWidth) {
        return {
          fittedFontSize: hardMinFontSize,
          displayText: wrapped,
          x: canvasWidth / 2,
          y,
          wrapped: true,
          truncated: false,
        };
      }

      // ── Rule B fallback: truncate to First + Last ───────────────────────
      const truncated = truncateName(text);
      const truncWidth = measureText(truncated, hardMinFontSize, fontFamily, bold);

      // If even truncated doesn't fit, just use it anyway at hardMin
      return {
        fittedFontSize: truncWidth <= boxWidth ? hardMinFontSize : hardMinFontSize,
        displayText: truncated,
        x: canvasWidth / 2,
        y,
        wrapped: false,
        truncated: true,
      };
    },
    [measureText, wrapName, truncateName]
  );

  return { fitText, measureText, truncateName, wrapName };
}
