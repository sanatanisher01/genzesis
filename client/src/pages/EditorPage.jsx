import React, { useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import CanvasEditor from '../components/CanvasEditor/CanvasEditor.jsx';
import Toolbar from '../components/CanvasEditor/Toolbar.jsx';
import TokenPanel from '../components/CanvasEditor/TokenPanel.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorBanner from '../components/ui/ErrorBanner.jsx';
import { saveTemplate, loadTemplate } from '../utils/templateStore.js';
import { setCanvasMemory } from '../utils/canvasMemory.js';

export default function EditorPage() {
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const [canvas, setCanvas] = useState(null);
  const [saveMsg, setSaveMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [maxFontSize, setMaxFontSize] = useState(48);
  const [minFontSize, setMinFontSize] = useState(36);
  const [strictMode, setStrictMode] = useState(false);

  const handleCanvasReady = useCallback(async (fabricCanvas) => {
    setCanvas(fabricCanvas);

    // Restore saved template from IndexedDB + localStorage
    try {
      const saved = await loadTemplate();
      if (saved?.canvasJSON) {
        editorRef.current?.loadFromJSON(saved.canvasJSON);
      }
    } catch {
      // ignore — fresh start
    }
  }, []);

  const handleAddToken = useCallback((token) => {
    editorRef.current?.addTextToken(token);
  }, []);

  const handleSaveTemplate = async () => {
    const json = editorRef.current?.exportJSON();
    if (!json || json === '{}') {
      setError('Nothing to save. Upload a template and add tokens first.');
      return;
    }
    setSaving(true);
    // Always keep latest in memory first (no size limit)
    setCanvasMemory(json);
    try {
      await saveTemplate(json);
      setSaveMsg('Template saved!');
      setTimeout(() => setSaveMsg(''), 2500);
    } catch (err) {
      // IDB save failed but memory is set — user can still proceed this session
      setSaveMsg('Saved in session (persistent save failed)');
      setTimeout(() => setSaveMsg(''), 3000);
      console.warn('[EditorPage] IDB save failed:', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    const json = editorRef.current?.exportJSON();
    if (json && json !== '{}') {
      setCanvasMemory(json); // always set memory — never fails
      try { await saveTemplate(json); } catch {} // best-effort persist
    }
    navigate('/bulk');
  };

  return (
    <div className="page" style={{ overflow: 'hidden' }}>
      {error && (
        <div style={{ padding: '8px 24px 0' }}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </div>
      )}

      <div className="editor-layout">
        {/* Left panel */}
        <div className="editor-left">
          <TokenPanel onAddToken={handleAddToken} />
          <Toolbar canvas={canvas} />
        </div>

        {/* Centre: canvas */}
        <div className="editor-center">
          <CanvasEditor ref={editorRef} onCanvasReady={handleCanvasReady} />
        </div>

        {/* Right panel: settings */}
        <div className="editor-right">
          <div className="settings-panel">
            <p className="settings-panel__title">Text Fitting</p>

            <div className="settings-field">
              <label htmlFor="maxFontSize">Max font size (Rule A start)</label>
              <input
                id="maxFontSize"
                type="number"
                min={20}
                max={120}
                value={maxFontSize}
                onChange={(e) => setMaxFontSize(Number(e.target.value))}
              />
            </div>

            <div className="settings-field">
              <label htmlFor="minFontSize">Min font size (Rule A end)</label>
              <input
                id="minFontSize"
                type="number"
                min={8}
                max={80}
                value={minFontSize}
                onChange={(e) => setMinFontSize(Number(e.target.value))}
              />
            </div>

            <div className="settings-field">
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={strictMode}
                  onChange={(e) => setStrictMode(e.target.checked)}
                />
                Strict mode (Rule B: truncate only, no wrap)
              </label>
            </div>

            <div
              style={{
                fontSize: '11px',
                color: 'var(--color-text-muted)',
                lineHeight: 1.5,
                marginTop: '8px',
              }}
            >
              <strong>Rule A:</strong> Shrink {maxFontSize}→{minFontSize}px
              <br />
              <strong>Rule B:</strong> {strictMode ? 'Truncate to First + Last' : 'Wrap to 2 lines, then truncate'}
              <br />
              <strong>Rule C:</strong> Always centre horizontally
            </div>
          </div>

          <div className="settings-panel">
            <p className="settings-panel__title">Instructions</p>
            <ol
              style={{
                fontSize: '12px',
                color: 'var(--color-text-muted)',
                paddingLeft: '16px',
                lineHeight: 1.8,
              }}
            >
              <li>Upload a PNG/JPEG template</li>
              <li>Click tokens to add them</li>
              <li>Select a token to style it</li>
              <li>Save, then proceed to Bulk Send</li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="editor-footer">
          {saveMsg && (
            <span
              style={{
                fontSize: '13px',
                color: 'var(--color-success)',
                alignSelf: 'center',
              }}
            >
              ✓ {saveMsg}
            </span>
          )}
          <Button variant="secondary" onClick={handleSaveTemplate} loading={saving}>
            💾 Save Template
          </Button>
          <Button variant="primary" onClick={handleNext}>
            Next: Bulk Send →
          </Button>
        </div>
      </div>
    </div>
  );
}
