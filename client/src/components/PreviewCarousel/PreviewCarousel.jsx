import React, { useEffect, useRef, useState } from 'react';
import { getLongestName, getShortestName, getMedianName } from '../../utils/nameUtils.js';
import { replaceTokens } from '../../utils/tokenHelpers.js';
import { useTextFitting } from '../../hooks/useTextFitting.js';
import Button from '../ui/Button.jsx';

const PREVIEW_SCALE = 0.35;
const CANVAS_WIDTH = 842;
const CANVAS_HEIGHT = 595;
const PREVIEW_W = Math.round(CANVAS_WIDTH * PREVIEW_SCALE);
const PREVIEW_H = Math.round(CANVAS_HEIGHT * PREVIEW_SCALE);

function CertPreviewCanvas({ canvasJSON, participant, label }) {
  const canvasRef = useRef(null);
  const fabricRef = useRef(null);
  const { fitText } = useTextFitting();

  useEffect(() => {
    if (!canvasRef.current || !canvasJSON) return;

    let disposed = false;

    import('fabric').then(({ fabric }) => {
      if (disposed) return;

      if (fabricRef.current) {
        try { fabricRef.current.dispose(); } catch {}
        fabricRef.current = null;
      }

      // Render at full canvas size — CSS transform handles the visual scaling
      const previewCanvas = new fabric.StaticCanvas(canvasRef.current, {
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        enableRetinaScaling: false,
      });
      fabricRef.current = previewCanvas;

      const data = typeof canvasJSON === 'string' ? JSON.parse(canvasJSON) : canvasJSON;
      previewCanvas.renderOnAddRemove = false;

      previewCanvas.loadFromJSON(data, () => {
        if (disposed) return;

        previewCanvas.getObjects().forEach((obj) => {
          if (!obj.token) return;

          const tokenKey = obj.token.replace(/^\{\{/, '').replace(/\}\}$/, '');
          const fieldMap = {
            name: participant.full_name,
            track: participant.track,
            duration: participant.duration,
            date: participant.issue_date,
            certificate_id: participant.certificate_id || 'GZ-PREVIEW',
          };
          const value = fieldMap[tokenKey] || obj.token;

          if (obj.token === '{{name}}') {
            const bb = obj.boundingBox || { width: 400, height: 60 };
            const result = fitText({
              text: participant.full_name || value,
              boxWidth: bb.width,
              boxHeight: bb.height,
              canvasWidth: CANVAS_WIDTH,
              y: obj.top,
              fontFamily: obj.fontFamily || 'Inter',
              bold: obj.fontWeight === 'bold',
            });
            obj.set({
              text: result.displayText,
              fontSize: result.fittedFontSize,
              left: CANVAS_WIDTH / 2,
              originX: 'center',
            });
          } else {
            obj.set({ text: value });
          }
        });

        previewCanvas.renderOnAddRemove = true;
        previewCanvas.requestRenderAll();
      });
    });

    return () => {
      disposed = true;
      if (fabricRef.current) {
        try { fabricRef.current.dispose(); } catch {}
        fabricRef.current = null;
      }
    };
  }, [canvasJSON, participant, fitText]);

  return (
    <div className="preview-item">
      <span className="preview-item__label">{label}</span>
      {/* Outer wrapper clips to the scaled size */}
      <div
        className="preview-item__canvas-wrap"
        style={{
          width: PREVIEW_W,
          height: PREVIEW_H,
          overflow: 'hidden',
          position: 'relative',
          borderRadius: '4px',
          border: '1px solid #E5E7EB',
          flexShrink: 0,
        }}
      >
        {/* Inner wrapper scales the full-size canvas down via CSS transform */}
        <div
          style={{
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            transformOrigin: 'top left',
            transform: `scale(${PREVIEW_SCALE})`,
            position: 'absolute',
            top: 0,
            left: 0,
          }}
        >
          <canvas ref={canvasRef} />
        </div>
      </div>
      <span className="preview-item__name" title={participant.full_name}>
        {participant.full_name}
      </span>
    </div>
  );
}

/**
 * PreviewCarousel — shows 3 representative certificate previews.
 *
 * @param {Object} props
 * @param {Array} props.participants - Full participant list
 * @param {string|Object} props.canvasJSON - Fabric canvas JSON
 * @param {() => void} props.onProceed - Called when user approves
 * @param {() => void} props.onEdit - Called when user wants to edit
 */
export default function PreviewCarousel({ participants, canvasJSON, onProceed, onEdit }) {
  const [previews, setPreviews] = useState([]);

  useEffect(() => {
    if (!participants || participants.length === 0) return;

    const longest = getLongestName(participants);
    const shortest = getShortestName(participants);
    const median = getMedianName(participants);

    const items = [];
    if (longest) items.push({ participant: longest, label: 'Longest Name' });
    if (shortest && shortest !== longest)
      items.push({ participant: shortest, label: 'Shortest Name' });
    if (median && median !== longest && median !== shortest)
      items.push({ participant: median, label: 'Median Name' });

    // Ensure we always have 3 (pad with duplicates if needed)
    while (items.length < 3 && participants.length > 0) {
      items.push({ participant: participants[items.length % participants.length], label: `Sample ${items.length + 1}` });
    }

    setPreviews(items.slice(0, 3));
  }, [participants]);

  if (!canvasJSON || previews.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state__icon">🖼️</div>
        <p className="empty-state__text">No template or participants to preview.</p>
      </div>
    );
  }

  return (
    <div className="preview-carousel">
      <div>
        <h3 className="preview-carousel__title">Preflight Preview</h3>
        <p className="preview-carousel__subtitle">
          Showing 3 representative certificates. Verify text fitting before sending.
        </p>
      </div>

      <div className="preview-carousel__items">
        {previews.map(({ participant, label }, i) => (
          <CertPreviewCanvas
            key={i}
            canvasJSON={canvasJSON}
            participant={participant}
            label={label}
          />
        ))}
      </div>

      <div className="preview-carousel__actions">
        <Button variant="secondary" onClick={onEdit}>
          ← Edit Template
        </Button>
        <Button variant="primary" onClick={onProceed}>
          Looks good — proceed ✓
        </Button>
      </div>
    </div>
  );
}
