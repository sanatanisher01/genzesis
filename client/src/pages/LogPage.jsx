import React, { useState, useCallback } from 'react';
import StatusLog from '../components/StatusLog/StatusLog.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorBanner from '../components/ui/ErrorBanner.jsx';

const AUTH_TOKEN_KEY = 'genzis_auth_token';

export default function LogPage() {
  const [authToken] = useState(
    () => localStorage.getItem(AUTH_TOKEN_KEY) || import.meta.env.VITE_ADMIN_TOKEN || ''
  );
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState(false);

  const authHeaders = useCallback(() => {
    const h = { 'Content-Type': 'application/json' };
    if (authToken) h['Authorization'] = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const handleExportCSV = async () => {
    try {
      const res = await fetch('/api/delivery/export-csv', {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const csv = await res.text();

      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `genzis-delivery-log-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(`Export failed: ${err.message}`);
    }
  };

  const handleRetryFailed = async () => {
    setRetrying(true);
    setError('');
    try {
      const res = await fetch('/api/delivery/retry-failed', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      // StatusLog will pick up the changes on next poll
      alert(`Retry queued for ${data.retried ?? 0} failed entries.`);
    } catch (err) {
      setError(`Retry failed: ${err.message}`);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h1 className="page-title">Delivery Log</h1>
            <p className="page-subtitle">
              Live status of all certificate deliveries. Refreshes every 3 seconds.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button variant="secondary" size="sm" onClick={handleExportCSV}>
              📥 Export CSV
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={retrying}
              onClick={handleRetryFailed}
            >
              🔄 Retry Failed
            </Button>
          </div>
        </div>
      </div>

      <div className="page-body">
        {error && (
          <div style={{ marginBottom: '16px' }}>
            <ErrorBanner message={error} onDismiss={() => setError('')} />
          </div>
        )}

        <StatusLog authToken={authToken} />
      </div>
    </div>
  );
}
