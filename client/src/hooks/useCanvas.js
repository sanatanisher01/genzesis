import { useEffect, useRef, useCallback } from 'react';

/**
 * useCanvas — Fabric.js canvas initialisation and helper hook.
 *
 * @param {React.RefObject<HTMLCanvasElement>} canvasRef - ref to the <canvas> element
 * @param {Object} options
 * @param {number} [options.width=842]
 * @param {number} [options.height=595]
 * @returns {{
 *   fabricRef: React.MutableRefObject<fabric.Canvas|null>,
 *   addTextToken: (token: string) => void,
 *   exportJSON: () => string,
 *   loadFromJSON: (json: string|Object) => void,
 *   setBackground: (imageUrl: string) => Promise<void>,
 *   clearCanvas: () => void,
 * }}
 */
export function useCanvas(canvasRef, { width = 842, height = 595 } = {}) {
  const fabricRef = useRef(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Dynamically import fabric to avoid SSR issues
    import('fabric').then(({ fabric }) => {
      if (fabricRef.current) return; // already initialised

      const canvas = new fabric.Canvas(canvasRef.current, {
        width,
        height,
        backgroundColor: '#ffffff',
        selection: true,
        preserveObjectStacking: true,
      });

      fabricRef.current = canvas;
    });

    return () => {
      if (fabricRef.current) {
        fabricRef.current.dispose();
        fabricRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Add a token text box to the canvas centre.
   */
  const addTextToken = useCallback((token) => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    import('fabric').then(({ fabric }) => {
      const text = new fabric.IText(token, {
        left: width / 2,
        top: height / 2,
        originX: 'center',
        originY: 'center',
        fontFamily: 'Inter',
        fontSize: 36,
        fill: '#111827',
        textAlign: 'center',
        selectable: true,
        evented: true,
        underline: false,
        linethrough: false,
        overline: false,
        // Custom properties
        token,
        boundingBox: { width: 400, height: 60 },
      });

      canvas.add(text);
      canvas.setActiveObject(text);
      canvas.renderAll();
    });
  }, [width, height]);

  /**
   * Export the canvas as a JSON string.
   * Includes all custom properties needed for server-side PDF generation.
   */
  const exportJSON = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return '{}';
    return JSON.stringify(
      canvas.toJSON(['token', 'boundingBox', 'isBackground'])
    );
  }, []);

  /**
   * Load canvas state from a JSON string or object.
   */
  const loadFromJSON = useCallback((json) => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const data = typeof json === 'string' ? json : JSON.stringify(json);

    canvas.loadFromJSON(data, () => {
      // Re-lock any background image objects
      canvas.getObjects().forEach((obj) => {
        if (obj.isBackground) {
          obj.set({ selectable: false, evented: false });
        }
      });
      canvas.renderAll();
    });
  }, []);

  /**
   * Set a background image from a URL, locking it in place.
   * Converts blob URLs to base64 data URLs so the image survives
   * localStorage serialisation and cross-page rendering.
   */
  const setBackground = useCallback((imageUrl) => {
    return new Promise((resolve, reject) => {
      const canvas = fabricRef.current;
      if (!canvas) return reject(new Error('Canvas not initialised'));

      // Convert blob URL → base64 data URL so it persists in localStorage
      const toDataURL = (url) =>
        new Promise((res, rej) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            res(c.toDataURL('image/png'));
          };
          img.onerror = () => rej(new Error('Failed to convert image to data URL'));
          img.src = url;
        });

      const loadIntoFabric = (dataUrl) => {
        import('fabric').then(({ fabric }) => {
          fabric.Image.fromURL(
            dataUrl,
            (img) => {
              if (!img) return reject(new Error('Failed to load image'));

              // Remove any existing background image
              const existing = canvas.getObjects().filter((o) => o.isBackground);
              existing.forEach((o) => canvas.remove(o));

              // Scale to fill canvas
              const scaleX = width / img.width;
              const scaleY = height / img.height;

              img.set({
                left: 0,
                top: 0,
                scaleX,
                scaleY,
                selectable: false,
                evented: false,
                isBackground: true,
                lockMovementX: true,
                lockMovementY: true,
                lockRotation: true,
                lockScalingX: true,
                lockScalingY: true,
                hasBorders: false,
                hasControls: false,
              });

              canvas.add(img);
              canvas.sendToBack(img);
              canvas.renderAll();
              resolve();
            },
            { crossOrigin: 'anonymous' }
          );
        });
      };

      // If it's a blob URL, convert to base64 first
      if (imageUrl.startsWith('blob:')) {
        toDataURL(imageUrl)
          .then(loadIntoFabric)
          .catch(reject);
      } else {
        loadIntoFabric(imageUrl);
      }
    });
  }, [width, height]);

  /**
   * Remove all non-background objects from the canvas.
   */
  const clearCanvas = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const toRemove = canvas.getObjects().filter((o) => !o.isBackground);
    toRemove.forEach((o) => canvas.remove(o));
    canvas.discardActiveObject();
    canvas.renderAll();
  }, []);

  return {
    fabricRef,
    addTextToken,
    exportJSON,
    loadFromJSON,
    setBackground,
    clearCanvas,
  };
}
