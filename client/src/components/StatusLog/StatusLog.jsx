import React, { useEffect, useState, useCallback } from 'react';

const POLL_INTERVAL = 3000; // 3 seconds

function StatusBadge({ status }) {
  if (status === 'sent') {
    return <span className="status-badge status-badge--sent">✓ Sent</span>;
  }
  if (status === 'failed') {
    return <span className="status-badge status-badge--failed">✗ Failed</span>;
  }
  return <span className="status-badge status-badge--pending">⏳ Pending</span>;
}

/**
 * StatusLog — live delivery status table with 3-second polling.
 *
 * @param {Object} props
 * @param {string} [props.jobId] - Optional job ID to filter logs
 * @param {string} [props.authToken] - Bearer token for API auth
 */
export default function StatusLog({ jobId, authToken }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async () => {
    try {
      const url = jobId
        ? `/api/delivery/status/${jobId}`
        : '/api/delivery/status';

      const headers = {};
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLogs(data.logs || data || []);
      setError('');
    } catch (err) {
      setError(`Failed to fetch logs: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [jobId, authToken]);

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchLogs]);

  const sentCount = logs.filter((l) => l.status === 'sent').length;
  const failedCount = logs.filter((l) => l.status === 'failed').length;
  const pendingCount = logs.filter((l) => l.status === 'pending').length;

  return (
    <div className="status-log">
      <div className="status-log__header">
        <span className="status-log__title">Delivery Log</span>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          {sentCount > 0 && (
            <span style={{ fontSize: '12px', color: 'var(--color-success)' }}>
              ✓ {sentCount} sent
            </span>
          )}
          {pendingCount > 0 && (
            <span style={{ fontSize: '12px', color: 'var(--color-warning)' }}>
              ⏳ {pendingCount} pending
            </span>
          )}
          {failedCount > 0 && (
            <span style={{ fontSize: '12px', color: 'var(--color-danger)' }}>
              ✗ {failedCount} failed
            </span>
          )}
          <span className="status-log__count">{logs.length} total</span>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '10px 16px',
            background: 'var(--color-danger-bg)',
            color: 'var(--color-danger)',
            fontSize: '13px',
          }}
        >
          {error}
        </div>
      )}

      {loading && logs.length === 0 ? (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          Loading…
        </div>
      ) : logs.length === 0 ? (
        <div className="empty-state" style={{ padding: '32px' }}>
          <div className="empty-state__icon">📭</div>
          <p className="empty-state__text">No delivery records yet.</p>
        </div>
      ) : (
        <div className="status-table-wrapper">
          <table className="status-table" aria-label="Delivery status log">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Track</th>
                <th scope="col">Cert ID</th>
                <th scope="col">Status</th>
                <th scope="col">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log, i) => (
                <tr key={log.certId || i}>
                  <td>{log.name}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                    {log.email}
                  </td>
                  <td>{log.track}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                    {log.certId}
                  </td>
                  <td>
                    <StatusBadge status={log.status} />
                    {log.status === 'failed' && log.smtpError && (
                      <div className="smtp-error">{log.smtpError}</div>
                    )}
                  </td>
                  <td style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    {log.timestamp
                      ? new Date(log.timestamp).toLocaleString()
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
