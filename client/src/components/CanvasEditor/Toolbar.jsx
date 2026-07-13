import React, { useState, useEffect, useCallback } from 'react';

const FONT_OPTIONS = [
  { value: 'Inter', label: 'Inter' },
  { value: 'Montserrat', label: 'Montserrat' },
  { value: 'Playfair Display', label: 'Playfair Display' },
];

const ALIGN_OPTIONS = [
  { value: 'left', label: '⬅ Left' },
  { value: 'center', label: '↔ Center' },
  { value: 'right', label: '➡ Right' },
];

/**
 * Toolbar — controls for the currently selected Fabric.js object.
 *
 * @param {Object} props
 * @param {import('fabric').Canvas | null} props.canvas - Fabric canvas instance
 */
export default function Toolbar({ canvas }) {
  const [selectedObj, setSelectedObj] = useState(null);
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontSize, setFontSize] = useState(36);
  const [color, setColor] = useState('#111827');
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [align, setAlign] = useState('center');

  // Sync state when selection changes
  useEffect(() => {
    if (!canvas) return;

    const onSelected = (e) => {
      const obj = e.selected?.[0] || e.target;
      if (!obj || obj.isBackground) {
        setSelectedObj(null);
        return;
      }
      setSelectedObj(obj);
      setFontFamily(obj.fontFamily || 'Inter');
      setFontSize(obj.fontSize || 36);
      setColor(obj.fill || '#111827');
      setBold(obj.fontWeight === 'bold');
      setItalic(obj.fontStyle === 'italic');
      setAlign(obj.textAlign || 'center');
    };

    const onCleared = () => setSelectedObj(null);

    canvas.on('selection:created', onSelected);
    canvas.on('selection:updated', onSelected);
    canvas.on('selection:cleared', onCleared);

    return () => {
      canvas.off('selection:created', onSelected);
      canvas.off('selection:updated', onSelected);
      canvas.off('selection:cleared', onCleared);
    };
  }, [canvas]);

  // Load Google Fonts via WebFontLoader when font changes
  const loadFont = useCallback((family) => {
    if (typeof window === 'undefined') return;
    if (family === 'Inter') return; // already loaded via @fontsource

    import('webfontloader').then((WebFont) => {
      const loader = WebFont.default || WebFont;
      loader.load({
        google: { families: [`${family}:400,700`] },
      });
    });
  }, []);

  const applyProp = useCallback(
    (props) => {
      if (!canvas || !selectedObj) return;
      selectedObj.set(props);
      canvas.renderAll();
    },
    [canvas, selectedObj]
  );

  const handleFontFamily = (value) => {
    setFontFamily(value);
    loadFont(value);
    applyProp({ fontFamily: value });
  };

  const handleFontSize = (value) => {
    const size = Math.max(8, Math.min(200, Number(value)));
    setFontSize(size);
    applyProp({ fontSize: size });
  };

  const handleColor = (value) => {
    setColor(value);
    applyProp({ fill: value });
  };

  const handleBold = () => {
    const next = !bold;
    setBold(next);
    applyProp({ fontWeight: next ? 'bold' : 'normal' });
  };

  const handleItalic = () => {
    const next = !italic;
    setItalic(next);
    applyProp({ fontStyle: next ? 'italic' : 'normal' });
  };

  const handleAlign = (value) => {
    setAlign(value);
    applyProp({ textAlign: value });
  };

  const handleBringForward = () => {
    if (!canvas || !selectedObj) return;
    canvas.bringForward(selectedObj);
    canvas.renderAll();
  };

  const handleSendBackward = () => {
    if (!canvas || !selectedObj) return;
    canvas.sendBackwards(selectedObj);
    canvas.renderAll();
  };

  const handleDelete = () => {
    if (!canvas || !selectedObj) return;
    const confirmed = window.confirm('Delete this text box?');
    if (!confirmed) return;
    canvas.remove(selectedObj);
    canvas.discardActiveObject();
    canvas.renderAll();
    setSelectedObj(null);
  };

  if (!selectedObj) {
    return (
      <div className="toolbar">
        <p className="toolbar-empty">Select a text box to edit its properties.</p>
      </div>
    );
  }

  return (
    <div className="toolbar">
      {/* Font family */}
      <div className="toolbar-section">
        <span className="toolbar-label">Font</span>
        <select
          className="toolbar-select"
          value={fontFamily}
          onChange={(e) => handleFontFamily(e.target.value)}
          aria-label="Font family"
        >
          {FONT_OPTIONS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {/* Font size + color */}
      <div className="toolbar-section">
        <span className="toolbar-label">Size &amp; Color</span>
        <div className="toolbar-row">
          <input
            type="number"
            className="toolbar-input"
            value={fontSize}
            min={8}
            max={200}
            onChange={(e) => handleFontSize(e.target.value)}
            aria-label="Font size"
          />
          <input
            type="color"
            className="toolbar-color"
            value={color}
            onChange={(e) => handleColor(e.target.value)}
            aria-label="Text color"
          />
        </div>
      </div>

      {/* Bold / Italic */}
      <div className="toolbar-section">
        <span className="toolbar-label">Style</span>
        <div className="toolbar-row">
          <button
            type="button"
            className={`toolbar-btn${bold ? ' toolbar-btn--active' : ''}`}
            onClick={handleBold}
            aria-pressed={bold}
            aria-label="Bold"
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            className={`toolbar-btn${italic ? ' toolbar-btn--active' : ''}`}
            onClick={handleItalic}
            aria-pressed={italic}
            aria-label="Italic"
          >
            <em>I</em>
          </button>
        </div>
      </div>

      {/* Alignment */}
      <div className="toolbar-section">
        <span className="toolbar-label">Alignment</span>
        <div className="toolbar-row">
          {ALIGN_OPTIONS.map((a) => (
            <button
              key={a.value}
              type="button"
              className={`toolbar-btn${align === a.value ? ' toolbar-btn--active' : ''}`}
              onClick={() => handleAlign(a.value)}
              aria-pressed={align === a.value}
              aria-label={`Align ${a.value}`}
              style={{ flex: 1, fontSize: '11px' }}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>

      {/* Layer order */}
      <div className="toolbar-section">
        <span className="toolbar-label">Layer</span>
        <div className="toolbar-row">
          <button
            type="button"
            className="toolbar-btn"
            onClick={handleBringForward}
            aria-label="Bring forward"
            style={{ flex: 1 }}
          >
            ↑ Forward
          </button>
          <button
            type="button"
            className="toolbar-btn"
            onClick={handleSendBackward}
            aria-label="Send backward"
            style={{ flex: 1 }}
          >
            ↓ Backward
          </button>
        </div>
      </div>

      {/* Delete */}
      <div className="toolbar-section">
        <button
          type="button"
          className="toolbar-btn toolbar-btn--danger"
          onClick={handleDelete}
          aria-label="Delete selected object"
          style={{ width: '100%' }}
        >
          🗑 Delete
        </button>
      </div>
    </div>
  );
}
