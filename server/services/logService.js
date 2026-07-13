/**
 * logService — in-memory delivery log store with CSV export.
 *
 * Each entry: { name, email, track, certId, status, timestamp, smtpError?, jobId? }
 */

/** @type {Map<string, Object>} certId → log entry */
const store = new Map();

/**
 * Write a new log entry.
 *
 * @param {Object} entry
 * @param {string} entry.name
 * @param {string} entry.email
 * @param {string} entry.track
 * @param {string} entry.certId
 * @param {'pending'|'sent'|'failed'} entry.status
 * @param {string} [entry.jobId]
 * @param {string} [entry.smtpError]
 */
function writeBack(entry) {
  const record = {
    name: entry.name || '',
    email: entry.email || '',
    track: entry.track || '',
    certId: entry.certId || '',
    status: entry.status || 'pending',
    timestamp: entry.timestamp || new Date().toISOString(),
    jobId: entry.jobId || null,
    smtpError: entry.smtpError || null,
  };
  store.set(record.certId, record);
  return record;
}

/**
 * Update the status of an existing entry.
 *
 * @param {string} certId
 * @param {'pending'|'sent'|'failed'} status
 * @param {string} [smtpError]
 */
function updateStatus(certId, status, smtpError) {
  const entry = store.get(certId);
  if (!entry) return null;
  entry.status = status;
  entry.timestamp = new Date().toISOString();
  if (smtpError !== undefined) entry.smtpError = smtpError;
  store.set(certId, entry);
  return entry;
}

/**
 * Get all log entries as an array (newest first).
 *
 * @returns {Object[]}
 */
function getAll() {
  return Array.from(store.values()).reverse();
}

/**
 * Get log entries for a specific job.
 *
 * @param {string} jobId
 * @returns {Object[]}
 */
function getByJobId(jobId) {
  return Array.from(store.values())
    .filter((e) => e.jobId === jobId)
    .reverse();
}

/**
 * Get all failed entries, optionally filtered by jobId.
 *
 * @param {string} [jobId]
 * @returns {Object[]}
 */
function getFailed(jobId) {
  return Array.from(store.values()).filter(
    (e) => e.status === 'failed' && (!jobId || e.jobId === jobId)
  );
}

/**
 * Export all log entries as a CSV string.
 *
 * @returns {string}
 */
function exportCSV() {
  const headers = ['Name', 'Email', 'Track', 'Cert ID', 'Status', 'Timestamp', 'SMTP Error'];
  const rows = Array.from(store.values()).map((e) => [
    csvEscape(e.name),
    csvEscape(e.email),
    csvEscape(e.track),
    csvEscape(e.certId),
    csvEscape(e.status),
    csvEscape(e.timestamp),
    csvEscape(e.smtpError || ''),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Clear all log entries (for testing).
 */
function clearAll() {
  store.clear();
}

function csvEscape(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

module.exports = { writeBack, updateStatus, getAll, getByJobId, getFailed, exportCSV, clearAll };
