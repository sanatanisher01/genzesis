/**
 * pdfService — PDF generation using pdf-lib.
 */

const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');
const fs = require('fs');
const path = require('path');

const { applyFittingRules } = require('./textFittingService');
const { replaceTokens } = require('../utils/tokenHelpers');

// PDF page dimensions: A4 landscape at 300 DPI
const PDF_WIDTH = 2480;
const PDF_HEIGHT = 1748;

// Canvas dimensions (must match client)
const CANVAS_WIDTH = 842;
const CANVAS_HEIGHT = 595;

// Scale factors from canvas coords to PDF coords
const SCALE_X = PDF_WIDTH / CANVAS_WIDTH;
const SCALE_Y = PDF_HEIGHT / CANVAS_HEIGHT;

function hexToRgb(hex) {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

async function loadFont(pdfDoc, fontFamily, bold, italic) {
  const fontsDir = path.join(__dirname, '..', 'fonts');
  const variants = [
    bold && italic ? `${fontFamily}-BoldItalic.ttf` : null,
    bold ? `${fontFamily}-Bold.ttf` : null,
    italic ? `${fontFamily}-Italic.ttf` : null,
    `${fontFamily}-Regular.ttf`,
    `${fontFamily}.ttf`,
  ].filter(Boolean);

  for (const filename of variants) {
    const fontPath = path.join(fontsDir, filename);
    if (fs.existsSync(fontPath)) {
      try {
        const fontBytes = fs.readFileSync(fontPath);
        pdfDoc.registerFontkit(fontkit);
        return await pdfDoc.embedFont(fontBytes);
      } catch {
        // continue to next variant
      }
    }
  }

  const fallback = bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica;
  return pdfDoc.embedFont(fallback);
}

/**
 * Extract image bytes from:
 *  1. A file path on disk
 *  2. A base64 data URL inside the canvas JSON objects (background image)
 */
function extractImageSource(templateImagePath, canvasData) {
  // 1. File path
  if (templateImagePath && fs.existsSync(templateImagePath)) {
    const bytes = fs.readFileSync(templateImagePath);
    const ext = path.extname(templateImagePath).toLowerCase();
    return { bytes, type: ext === '.png' ? 'png' : 'jpg' };
  }

  // 2. Find image object in canvas JSON — check isBackground flag OR any image with data: src
  const objects = canvasData?.objects || [];
  const bgObj = objects.find(
    (o) => o.type === 'image' && o.src && o.src.startsWith('data:')
  );

  if (bgObj?.src) {
    const match = bgObj.src.match(/^data:(image\/\w+);base64,(.+)$/);
    if (match) {
      const type = match[1].includes('png') ? 'png' : 'jpg';
      const bytes = Buffer.from(match[2], 'base64');
      console.log(`[pdfService] Found background image in canvas JSON (${type}, ${Math.round(bytes.length / 1024)}KB)`);
      return { bytes, type };
    }
  }

  return null;
}

/**
 * Generate a certificate PDF.
 */
async function generateCertificate(templateImagePath, canvasJSON, participantData) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([PDF_WIDTH, PDF_HEIGHT]);

  const canvasData =
    typeof canvasJSON === 'string' ? JSON.parse(canvasJSON) : canvasJSON;

  // ── Embed background image ───────────────────────────────────────────────
  const imgSource = extractImageSource(templateImagePath, canvasData);
  if (imgSource) {
    try {
      const image = imgSource.type === 'png'
        ? await pdfDoc.embedPng(imgSource.bytes)
        : await pdfDoc.embedJpg(imgSource.bytes);

      page.drawImage(image, { x: 0, y: 0, width: PDF_WIDTH, height: PDF_HEIGHT });
    } catch (imgErr) {
      console.warn('[pdfService] Could not embed background image:', imgErr.message);
    }
  } else {
    console.warn('[pdfService] No background image found — generating text-only PDF');
  }

  // ── Token replacement data ───────────────────────────────────────────────
  const tokenData = {
    name: participantData.full_name || '',
    track: participantData.track || '',
    duration: participantData.duration || '',
    date: participantData.issue_date || participantData.date || '',
    certificate_id: participantData.certificate_id || '',
  };

  const objects = canvasData?.objects || [];

  // ── Draw text layers ─────────────────────────────────────────────────────
  for (const obj of objects) {
    if (obj.type === 'image') continue;
    if (obj.type !== 'i-text' && obj.type !== 'text') continue;

    const rawText = obj.text || '';
    const token = obj.token || null;

    let displayText = replaceTokens(rawText, tokenData);

    // Scale font size from canvas coords to PDF coords
    let fontSize = (obj.fontSize || 36) * SCALE_Y;

    if (token === '{{name}}' && tokenData.name) {
      const bb = obj.boundingBox || { width: 400, height: 60 };
      const scaledBB = { width: bb.width * SCALE_X, height: bb.height * SCALE_Y };
      const fitting = applyFittingRules(tokenData.name, scaledBB, {
        fontFamily: obj.fontFamily || 'Inter',
        bold: obj.fontWeight === 'bold',
        maxFontSize: (obj.fontSize || 48) * SCALE_Y,
        minFontSize: 36 * SCALE_Y,
        hardMinFontSize: 28 * SCALE_Y,
      });
      displayText = fitting.displayText;
      fontSize = fitting.fontSize;
    }

    if (!displayText) continue;

    const isBold = obj.fontWeight === 'bold';
    const isItalic = obj.fontStyle === 'italic';
    const font = await loadFont(pdfDoc, obj.fontFamily || 'Inter', isBold, isItalic);
    const fillColor = hexToRgb(obj.fill || '#111827');

    // ── Coordinate conversion ──────────────────────────────────────────────
    // Fabric: origin top-left of canvas, y increases downward
    // pdf-lib: origin bottom-left of page, y increases upward
    //
    // Fabric stores `left` and `top` as the position of the object's
    // origin point (which depends on originX/originY).
    //
    // We need the TOP-LEFT corner of the text bounding box in canvas coords,
    // then convert to PDF baseline coords.

    const fabricLeft = obj.left || 0;   // canvas x of origin point
    const fabricTop  = obj.top  || 0;   // canvas y of origin point
    const originX    = obj.originX || 'left';
    const originY    = obj.originY || 'top';
    const textAlign  = obj.textAlign || 'left';

    const lines = displayText.split('\n');
    const lineHeight = fontSize * 1.2;

    // Estimate total text width for the widest line (for alignment)
    const lineWidths = lines.map((l) => font.widthOfTextAtSize(l, fontSize));
    const maxWidth   = Math.max(...lineWidths);

    // Resolve the LEFT edge of the text block in canvas coords
    let blockLeft;
    if (originX === 'center') {
      blockLeft = fabricLeft - maxWidth / 2 / SCALE_X; // canvas units
    } else if (originX === 'right') {
      blockLeft = fabricLeft - maxWidth / SCALE_X;
    } else {
      blockLeft = fabricLeft;
    }

    // Resolve the TOP edge of the text block in canvas coords
    const totalTextHeight = lines.length * lineHeight;
    let blockTop;
    if (originY === 'center') {
      blockTop = fabricTop - (totalTextHeight / 2) / SCALE_Y;
    } else if (originY === 'bottom') {
      blockTop = fabricTop - totalTextHeight / SCALE_Y;
    } else {
      blockTop = fabricTop;
    }

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];
      if (!line) continue;

      const lineWidth = font.widthOfTextAtSize(line, fontSize);

      // X: start of this line in PDF coords
      let lineX;
      if (textAlign === 'center') {
        // Centre each line within the block width
        lineX = (blockLeft * SCALE_X) + (maxWidth - lineWidth) / 2;
      } else if (textAlign === 'right') {
        lineX = (blockLeft * SCALE_X) + (maxWidth - lineWidth);
      } else {
        lineX = blockLeft * SCALE_X;
      }

      // Y: pdf-lib y is the text baseline (bottom of most characters)
      // blockTop is the top of the text block in canvas coords
      // Each line descends by lineHeight
      const canvasLineTop = blockTop + (lineIdx * lineHeight / SCALE_Y);
      // Convert canvas top → PDF baseline
      // PDF y = PDF_HEIGHT - (canvas_y * SCALE_Y) - fontSize (approx ascender)
      const pdfY = PDF_HEIGHT - (canvasLineTop * SCALE_Y) - fontSize;

      page.drawText(line, {
        x: Math.max(0, lineX),
        y: Math.max(0, pdfY),
        size: fontSize,
        font,
        color: fillColor,
        // Explicitly disable decorations — Fabric may serialise these
        lineHeight: fontSize * 1.2,
      });
    }
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

function buildFilename(certId, fullName) {
  const safeName = (fullName || 'Participant')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_\-]/g, '');
  return `${certId}_${safeName}.pdf`;
}

module.exports = { generateCertificate, buildFilename };
