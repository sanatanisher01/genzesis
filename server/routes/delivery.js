const express = require('express');
const router = express.Router();
const logService = require('../services/logService');
const { bulkSend } = require('../services/emailService');

// In-memory job registry (jobId → generator + metadata)
const activeJobs = new Map();

/**
 * POST /api/delivery/send
 * Trigger send for a jobId (starts SSE stream via /bulk-generate/:jobId/progress).
 * This endpoint is a lightweight trigger; actual streaming is on the certificates route.
 */
router.post('/send', (req, res) => {
  const { jobId } = req.body;
  if (!jobId) {
    return res.status(400).json({ error: 'jobId is required' });
  }

  const job = activeJobs.get(jobId);
  if (!job) {
    return res.status(404).json({ error: `Job "${jobId}" not found` });
  }

  res.json({ message: 'Send triggered', jobId });
});

/**
 * GET /api/delivery/status
 * Returns all delivery log entries.
 */
router.get('/status', (req, res) => {
  const logs = logService.getAll();
  res.json({ logs, total: logs.length });
});

/**
 * GET /api/delivery/status/:jobId
 * Returns delivery log entries for a specific job.
 */
router.get('/status/:jobId', (req, res) => {
  const { jobId } = req.params;
  const logs = logService.getByJobId(jobId);
  res.json({ logs, total: logs.length, jobId });
});

/**
 * GET /api/delivery/export-csv
 * Returns all log entries as a CSV download.
 */
router.get('/export-csv', (req, res) => {
  const csv = logService.exportCSV();
  const filename = `genzis-delivery-log-${new Date().toISOString().slice(0, 10)}.csv`;
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

/**
 * POST /api/delivery/retry-failed
 * Retry all failed entries (optionally filtered by jobId).
 * Re-queues them as pending — actual resend is handled by a new bulk job.
 */
router.post('/retry-failed', async (req, res) => {
  const { jobId } = req.body;
  const failed = logService.getFailed(jobId);

  if (failed.length === 0) {
    return res.json({ retried: 0, message: 'No failed entries to retry' });
  }

  // Reset status to pending so they show up in the next send
  for (const entry of failed) {
    logService.updateStatus(entry.certId, 'pending', null);
  }

  res.json({
    retried: failed.length,
    message: `${failed.length} entries reset to pending`,
  });
});

module.exports = router;
module.exports.activeJobs = activeJobs;
