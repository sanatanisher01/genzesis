const express = require('express');
const router = express.Router();
const { MOCK_DATASETS, MOCK_PARTICIPANTS } = require('../utils/mockData');

// ── Routes ────────────────────────────────────────────────────────────────────

/**
 * GET /api/datasets
 * Returns list of available datasets.
 */
router.get('/', (req, res) => {
  res.json(MOCK_DATASETS);
});

/**
 * GET /api/datasets/:id/participants
 * Returns participants for a dataset.
 */
router.get('/:id/participants', (req, res) => {
  const { id } = req.params;
  const participants = MOCK_PARTICIPANTS[id];

  if (!participants) {
    return res.status(404).json({ error: `Dataset "${id}" not found` });
  }

  res.json(participants);
});

module.exports = router;
