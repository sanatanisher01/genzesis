/**
 * canvasMemory — in-memory store for the current canvas JSON.
 * Survives React Router navigation within the same browser tab.
 * No size limits. No serialisation. No storage APIs.
 */

let _canvasJSON = null;

export function setCanvasMemory(json) {
  _canvasJSON = json;
}

export function getCanvasMemory() {
  return _canvasJSON;
}

export function clearCanvasMemory() {
  _canvasJSON = null;
}
