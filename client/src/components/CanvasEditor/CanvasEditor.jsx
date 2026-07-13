import React, {
  useRef,
  useEffect,
  useState,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from 'react';
import { useCanvas } from '../../hooks/useCanvas.js';
import ErrorBanner from '../ui/ErrorBanner.jsx';

const CANVAS_WIDTH = 842;
const CANVAS_HEIGHT = 595;
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const ACCEPTED_TYPES = ['image/png', 'image/jpeg'];

/**
 * CanvasEditor — Fabric.js canvas with template upload and token placement.
 *
 * Exposes via ref:
 *   - exportJSON(): string
 *   - loadFromJSON(json): void
 *   - canvas: fabric.Canvas
 *
 * @param {Object} props
 * @param {(token: string) => void} [props.onAddToken] - called when a token is added externally
 * @param {(canvas: fabric.Canvas) => void} [props.onCanvasReady] - called once canvas is initialised
 */
const CanvasEditor = forwardRef(function CanvasEditor(
  { onCanvasReady },
  ref
) {
  const canvasElRef = useRef(null);
  const { fabricRef, addTextToken, exportJSON, loadFromJSON, setBackground } =
    useCanvas(canvasElRef, { width: CANVAS_WIDTH, height: CANVAS_HEIGHT });

  const [hasTemplate, setHasTemplate] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  // Expose methods to parent via ref
  useImperativeHandle(
    ref,
    () => ({
      exportJSON,
      loadFromJSON,
      addTextToken,
      get canvas() {
        return fabricRef.current;
      },
    }),
    [exportJSON, loadFromJSON, addTextToken, fabricRef]
  );

  // Notify parent when canvas is ready
  useEffect(() => {
    const interval = setInterval(() => {
      if (fabricRef.current) {
        onCanvasReady?.(fabricRef.current);
        clearInterval(interval);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [fabricRef, onCanvasReady]);

  const validateFile = (file) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return 'Only PNG and JPEG files are accepted.';
    }
    if (file.size > MAX_FILE_SIZE) {
      return 'File size must be 20 MB or less.';
    }
    return null;
  };

  const handleFile = useCallback(
    async (file) => {
      setUploadError('');
      const error = validateFile(file);
      if (error) {
        setUploadError(error);
        return;
      }

      const url = URL.createObjectURL(file);
      try {
        await setBackground(url);
        setHasTemplate(true);
      } catch (err) {
        setUploadError('Failed to load image. Please try again.');
      }
    },
    [setBackground]
  );

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleFileInput = (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    // Reset input so same file can be re-selected
    e.target.value = '';
  };

  const handleDropZoneClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', height: '100%' }}>
      {uploadError && (
        <ErrorBanner
          message={uploadError}
          onDismiss={() => setUploadError('')}
        />
      )}

      <div
        className="canvas-container-wrapper"
        style={{ position: 'relative' }}
      >
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg"
          style={{ display: 'none' }}
          onChange={handleFileInput}
          aria-label="Upload template image"
        />

        {/* Drop zone overlay — shown when no template loaded */}
        {!hasTemplate && (
          <div
            className={`canvas-drop-zone${isDragging ? ' canvas-drop-zone--active' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={handleDropZoneClick}
            role="button"
            tabIndex={0}
            aria-label="Upload certificate template"
            onKeyDown={(e) => e.key === 'Enter' && handleDropZoneClick()}
            style={{ position: 'absolute', inset: 0, zIndex: 10 }}
          >
            <div className="canvas-drop-zone__icon">🖼️</div>
            <p className="canvas-drop-zone__text">
              Drop your certificate template here
              <br />
              or click to browse
            </p>
            <p className="canvas-drop-zone__hint">PNG or JPEG · max 20 MB</p>
          </div>
        )}

        {/* Fabric canvas */}
        <div
          onDrop={hasTemplate ? handleDrop : undefined}
          onDragOver={hasTemplate ? handleDragOver : undefined}
          onDragLeave={hasTemplate ? handleDragLeave : undefined}
          style={{ lineHeight: 0 }}
        >
          <canvas
            ref={canvasElRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            style={{
              display: 'block',
              maxWidth: '100%',
              maxHeight: '100%',
            }}
          />
        </div>

        {/* Replace template button when template is loaded */}
        {hasTemplate && (
          <button
            type="button"
            onClick={handleDropZoneClick}
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              padding: '4px 10px',
              fontSize: '11px',
              background: 'rgba(255,255,255,0.9)',
              border: '1px solid #D1D5DB',
              borderRadius: '4px',
              cursor: 'pointer',
              zIndex: 20,
            }}
            title="Replace template image"
          >
            Replace Template
          </button>
        )}
      </div>
    </div>
  );
});

export default CanvasEditor;
