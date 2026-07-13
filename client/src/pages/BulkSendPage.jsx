import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import PreviewCarousel from '../components/PreviewCarousel/PreviewCarousel.jsx';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorBanner from '../components/ui/ErrorBanner.jsx';
import { loadTemplate, hasTemplateSync } from '../utils/templateStore.js';
import { getCanvasMemory } from '../utils/canvasMemory.js';

const AUTH_TOKEN_KEY = 'genzis_auth_token';

export default function BulkSendPage() {
  const navigate = useNavigate();

  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [participants, setParticipants] = useState([]);
  const [loadingDatasets, setLoadingDatasets] = useState(true);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [error, setError] = useState('');

  const [showPreview, setShowPreview] = useState(false);
  const [previewApproved, setPreviewApproved] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');

  const [authToken, setAuthToken] = useState(
    () => localStorage.getItem(AUTH_TOKEN_KEY) || import.meta.env.VITE_ADMIN_TOKEN || ''
  );

  // Load canvas JSON — memory first (same tab), IDB as fallback (page reload)
  const [canvasJSON, setCanvasJSON] = useState(null);
  const [templateReady, setTemplateReady] = useState(false);

  useEffect(() => {
    // Check in-memory store first (set when user clicks "Next" from editor)
    const mem = getCanvasMemory();
    if (mem) {
      setCanvasJSON(mem);
      setTemplateReady(true);
      return;
    }
    // Fall back to IndexedDB (page was refreshed)
    loadTemplate()
      .then((saved) => {
        if (saved?.canvasJSON) setCanvasJSON(saved.canvasJSON);
        setTemplateReady(true);
      })
      .catch(() => setTemplateReady(true));
  }, []);

  const authHeaders = useCallback(() => {
    const h = { 'Content-Type': 'application/json' };
    if (authToken) h['Authorization'] = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  // Fetch datasets on mount
  useEffect(() => {
    const fetchDatasets = async () => {
      try {
        const res = await fetch('/api/datasets', { headers: authHeaders() });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setDatasets(data);
      } catch (err) {
        setError(`Failed to load datasets: ${err.message}`);
      } finally {
        setLoadingDatasets(false);
      }
    };
    fetchDatasets();
  }, [authHeaders]);

  // Fetch participants when dataset changes
  useEffect(() => {
    if (!selectedDatasetId) {
      setParticipants([]);
      return;
    }
    setLoadingParticipants(true);
    setPreviewApproved(false);

    const fetchParticipants = async () => {
      try {
        const res = await fetch(
          `/api/datasets/${selectedDatasetId}/participants`,
          { headers: authHeaders() }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setParticipants(data);
      } catch (err) {
        setError(`Failed to load participants: ${err.message}`);
      } finally {
        setLoadingParticipants(false);
      }
    };
    fetchParticipants();
  }, [selectedDatasetId, authHeaders]);

  const handleGenerateAndSend = async () => {
    if (!canvasJSON) {
      setError('No template found. Please design a template in the Editor first.');
      return;
    }
    if (!selectedDatasetId) {
      setError('Please select a dataset.');
      return;
    }

    setGenerating(true);
    setProgress(0);
    setProgressLabel('Preparing…');
    setError('');

    try {
      // Use memory first (guaranteed to have full base64 image),
      // fall back to IDB rehydration if memory was cleared (page reload)
      let fullCanvasJSON = getCanvasMemory() || canvasJSON;
      if (!fullCanvasJSON) {
        setError('No template found. Please go back to the Editor.');
        setGenerating(false);
        return;
      }
      // If it came from IDB state, do a fresh rehydration to be safe
      if (!getCanvasMemory()) {
        try {
          const fresh = await loadTemplate();
          if (fresh?.canvasJSON) fullCanvasJSON = fresh.canvasJSON;
        } catch {}
      }

      // Verify image is present
      try {
        const parsed = JSON.parse(fullCanvasJSON);
        const hasBg = (parsed.objects || []).some(
          (o) => o.isBackground && o.src && o.src.startsWith('data:')
        );
        if (!hasBg) {
          console.warn('[BulkSend] No background image in canvas — PDF will be text-only');
        }
      } catch {}

      // Start bulk generation job
      const res = await fetch('/api/bulk-generate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          canvasJSON: fullCanvasJSON,
          datasetId: selectedDatasetId,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }

      const { jobId, total: jobTotal } = await res.json();

      // SSE doesn't support custom headers — poll via fetch instead
      const pollProgress = async () => {
        let done = false;
        let lastIndex = 0;

        while (!done) {
          await new Promise((r) => setTimeout(r, 1200));

          try {
            const statusRes = await fetch(`/api/delivery/status`, {
              headers: authHeaders(),
            });
            if (!statusRes.ok) continue;
            const statusData = await statusRes.json();
            const logs = statusData.logs || [];

            const sent = logs.filter((l) => l.status === 'sent').length;
            const failed = logs.filter((l) => l.status === 'failed').length;
            const pending = logs.filter((l) => l.status === 'pending').length;
            const processed = sent + failed;

            const pct = jobTotal > 0 ? Math.round((processed / jobTotal) * 100) : 0;
            setProgress(pct);
            setProgressLabel(`${processed}/${jobTotal} — ${sent} sent, ${failed} failed, ${pending} pending`);

            if (processed >= jobTotal && jobTotal > 0) {
              done = true;
            }
          } catch {
            // keep polling on transient errors
          }
        }

        setGenerating(false);
        navigate('/log');
      };

      // Kick off the SSE stream (no auth header needed — use query param token)
      const sseUrl = `/api/bulk-generate/${jobId}/progress?token=${encodeURIComponent(authToken)}`;
      const eventSource = new EventSource(sseUrl);

      eventSource.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);

          if (data.type === 'done' || data.type === 'error') {
            eventSource.close();
            setGenerating(false);
            navigate('/log');
            return;
          }

          if (data.total > 0) {
            const pct = Math.round((data.index / data.total) * 100);
            setProgress(pct);
            setProgressLabel(
              `${data.index}/${data.total} — ${data.participant?.full_name || ''} (${data.status})`
            );
          }

          if (data.fatalError) {
            eventSource.close();
            setGenerating(false);
            setError(`Send stopped: ${data.error}`);
          }
        } catch {
          // ignore parse errors
        }
      };

      eventSource.onerror = () => {
        // SSE failed (likely auth) — fall back to polling
        eventSource.close();
        pollProgress();
      };

    } catch (err) {
      setGenerating(false);
      setError(`Generation failed: ${err.message}`);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Bulk Send</h1>
        <p className="page-subtitle">Select a dataset and send personalised certificates.</p>
      </div>

      <div className="page-body">
        {error && (
          <div style={{ marginBottom: '16px' }}>
            <ErrorBanner message={error} onDismiss={() => setError('')} />
          </div>
        )}

        <div className="bulk-send-layout">
          {/* Auth token input */}
          <div className="card">
            <h2 className="card__title">Authentication</h2>
            <div className="form-field">
              <label className="form-label" htmlFor="authToken">
                Admin Bearer Token
              </label>
              <input
                id="authToken"
                type="password"
                className="form-select"
                placeholder="Enter your admin token"
                value={authToken}
                onChange={(e) => {
                  setAuthToken(e.target.value);
                  localStorage.setItem(AUTH_TOKEN_KEY, e.target.value);
                }}
                autoComplete="off"
              />
            </div>
          </div>

          {/* Dataset selector */}
          <div className="card">
            <h2 className="card__title">1. Select Dataset</h2>
            <div className="form-field">
              <label className="form-label" htmlFor="dataset">
                Dataset
              </label>
              {loadingDatasets ? (
                <p style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
                  Loading datasets…
                </p>
              ) : (
                <select
                  id="dataset"
                  className="form-select"
                  value={selectedDatasetId}
                  onChange={(e) => setSelectedDatasetId(e.target.value)}
                >
                  <option value="">— Select a dataset —</option>
                  {datasets.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.name} ({ds.count} participants)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {loadingParticipants && (
              <p style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
                Loading participants…
              </p>
            )}

            {participants.length > 0 && (
              <div className="participant-count">
                📋 {participants.length} participants loaded
              </div>
            )}
          </div>

          {/* Template check */}
          <div className="card">
            <h2 className="card__title">2. Template</h2>
            {!templateReady ? (
              <p style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>Loading template…</p>
            ) : canvasJSON ? (
              <p style={{ fontSize: '13px', color: 'var(--color-success)' }}>
                ✓ Template loaded from editor
              </p>
            ) : (
              <p style={{ fontSize: '13px', color: 'var(--color-danger)' }}>
                ✗ No template found.{' '}
                <a href="/" style={{ color: 'var(--color-primary)' }}>
                  Go to Editor
                </a>{' '}
                to design one.
              </p>
            )}
          </div>

          {/* Preview + Send */}
          <div className="card">
            <h2 className="card__title">3. Preview &amp; Send</h2>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <Button
                variant="secondary"
                disabled={participants.length === 0 || !canvasJSON || !templateReady}
                onClick={() => setShowPreview(true)}
              >
                🔍 Preview (3 samples)
              </Button>

              <Button
                variant="primary"
                disabled={
                  participants.length === 0 ||
                  !canvasJSON ||
                  !templateReady ||
                  generating
                }
                loading={generating}
                onClick={handleGenerateAndSend}
              >
                🚀 Generate &amp; Send
              </Button>
            </div>

            {!previewApproved && participants.length > 0 && canvasJSON && (
              <p
                style={{
                  fontSize: '12px',
                  color: 'var(--color-text-muted)',
                  marginTop: '8px',
                }}
              >
                Preview and approve the template before sending.
              </p>
            )}

            {generating && (
              <div style={{ marginTop: '16px' }}>
                <div className="progress-bar-wrap">
                  <div
                    className="progress-bar"
                    style={{ width: `${progress}%` }}
                    role="progressbar"
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>
                <p className="progress-label">{progressLabel}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <Modal
          title="Certificate Preview"
          onClose={() => setShowPreview(false)}
        >
          <PreviewCarousel
            participants={participants}
            canvasJSON={canvasJSON}
            onProceed={() => {
              setPreviewApproved(true);
              setShowPreview(false);
            }}
            onEdit={() => setShowPreview(false)}
          />
        </Modal>
      )}
    </div>
  );
}
