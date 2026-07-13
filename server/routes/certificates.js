const express = require('express');
const router = express.Router();
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const { upload, handleUploadError } = require('../middleware/upload');
const { generateCertificate, buildFilename } = require('../services/pdfService');
const { bulkSend } = require('../services/emailService');
const logService = require('../services/logService');

// In-memory job store: jobId → { status, results[], error }
const jobs = new Map();

// ── Upload template ───────────────────────────────────────────────────────────
router.post(
  '/upload-template',
  (req, res, next) => {
    upload.single('template')(req, res, (err) => {
      if (err) return handleUploadError(err, req, res, next);
      next();
    });
  },
  (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    res.json({
      templatePath: req.file.path,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  }
);

// ── Single certificate preview ────────────────────────────────────────────────
router.post('/generate', async (req, res, next) => {
  try {
    const { templatePath, canvasJSON, participant } = req.body;
    if (!canvasJSON) return res.status(400).json({ error: 'canvasJSON is required' });
    if (!participant) return res.status(400).json({ error: 'participant is required' });

    const resolvedPath = templatePath ? path.resolve(templatePath) : null;
    const pdfBuffer = await generateCertificate(resolvedPath, canvasJSON, participant);
    const filename = buildFilename(participant.certificate_id || 'PREVIEW', participant.full_name || 'Participant');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// ── Bulk generation — starts job immediately ──────────────────────────────────
router.post('/bulk-generate', async (req, res, next) => {
  try {
    const { templatePath, canvasJSON, datasetId, participants: bodyParticipants } = req.body;

    if (!canvasJSON) return res.status(400).json({ error: 'canvasJSON is required' });

    let participants = bodyParticipants;
    if (!participants && datasetId) {
      const { getMockParticipantsByDatasetId } = require('../utils/mockData');
      participants = getMockParticipantsByDatasetId(datasetId);
      if (!participants) return res.status(404).json({ error: `Dataset "${datasetId}" not found` });
    }

    if (!participants || participants.length === 0) {
      return res.status(400).json({ error: 'No participants provided' });
    }

    const jobId = uuidv4();
    const resolvedTemplatePath = templatePath ? path.resolve(templatePath) : null;

    // Store job state
    jobs.set(jobId, {
      status: 'running',
      total: participants.length,
      processed: 0,
      events: [],
      startedAt: new Date().toISOString(),
      error: null,
    });

    // ── Start the job immediately in the background ──────────────────────────
    (async () => {
      const job = jobs.get(jobId);
      try {
        for await (const progress of bulkSend(participants, resolvedTemplatePath, canvasJSON, jobId)) {
          job.events.push(progress);
          job.processed = progress.index;
          if (progress.fatalError) {
            job.status = 'failed';
            job.error = progress.error;
            break;
          }
        }
        if (job.status !== 'failed') job.status = 'completed';
      } catch (err) {
        console.error('[bulk-generate] Job error:', err.message);
        job.status = 'failed';
        job.error = err.message;
      }
    })();

    res.json({ jobId, total: participants.length });
  } catch (err) {
    next(err);
  }
});

// ── SSE progress stream ───────────────────────────────────────────────────────
router.get('/bulk-generate/:jobId/progress', (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);

  if (!job) {
    return res.status(404).json({ error: `Job "${jobId}" not found` });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const sendEvent = (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
    if (res.flush) res.flush();
  };

  let sentIndex = 0;

  // Send any already-accumulated events, then poll for new ones
  const interval = setInterval(() => {
    const currentJob = jobs.get(jobId);
    if (!currentJob) {
      clearInterval(interval);
      res.end();
      return;
    }

    // Send any new events
    while (sentIndex < currentJob.events.length) {
      sendEvent(currentJob.events[sentIndex]);
      sentIndex++;
    }

    // Job finished
    if (currentJob.status === 'completed' || currentJob.status === 'failed') {
      clearInterval(interval);
      sendEvent({ type: currentJob.status === 'failed' ? 'error' : 'done', jobId, error: currentJob.error });
      res.end();
      setTimeout(() => jobs.delete(jobId), 60_000);
    }
  }, 500);

  req.on('close', () => clearInterval(interval));
});

module.exports = router;
module.exports.jobs = jobs;
