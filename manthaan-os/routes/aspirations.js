const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parse/sync');
const fs = require('fs');
const db = require('../db/queries');
const rulesEngine = require('../engine/rules');

const upload = multer({ dest: '/tmp' });

// GET /api/aspirations?gp=&district=&sector=&status=&funded=&limit=&offset=
router.get('/', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    
    const filters = {
      gp: req.query.gp,
      district: req.query.district,
      sector: req.query.sector,
      status: req.query.status,
      funded: req.query.funded,
      limit,
      offset
    };
    
    const aspirations = db.getAspirations(filters);
    const stats = db.getAspirationStats(filters);
    
    res.json({
      data: aspirations,
      stats,
      limit,
      offset
    });
  } catch (error) {
    console.error('Error fetching aspirations:', error);
    res.status(500).json({ error: 'Failed to fetch aspirations' });
  }
});

// POST /api/aspirations/upload (CSV upload with rule engine)
router.post('/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileContent = fs.readFileSync(req.file.path, 'utf-8');
    const records = csv.parse(fileContent, {
      columns: true,
      skip_empty_lines: true
    });

    const results = [];
    const seenAspir = new Set();

    for (const record of records) {
      const processedRecord = rulesEngine.runRulesOnRecord(record);
      results.push(processedRecord);

      // Save to database
      try {
        db.createAspiration(processedRecord);
      } catch (e) {
        // Log but continue
        console.error('Error saving aspiration:', e.message);
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    // Summary stats
    const summary = {
      total: results.length,
      accepted: results.filter(r => r.status === 'ACCEPT').length,
      review: results.filter(r => r.status === 'REVIEW').length,
      rejected: results.filter(r => r.status === 'REJECT').length,
      funded: results.filter(r => r.status === 'FUNDED').length,
      total_budget: results.reduce((sum, r) => sum + (r.total_budget || 0), 0)
    };

    res.json({
      message: 'Upload processed successfully',
      summary,
      results: results.slice(0, 100) // Return first 100 for review
    });
  } catch (error) {
    console.error('Error processing upload:', error);
    res.status(500).json({ error: 'Failed to process upload: ' + error.message });
  }
});

// POST /api/aspirations/run-rules (re-run rule engine on all records)
router.post('/run-rules', (req, res) => {
  try {
    const allAspirations = db.getAspirations({ limit: 10000, offset: 0 });
    let updated = 0;

    for (const aspiration of allAspirations) {
      const result = rulesEngine.runRulesOnRecord(aspiration);
      db.updateAspiration(aspiration.id, result);
      updated++;
    }

    res.json({
      message: 'Rules re-applied successfully',
      records_updated: updated
    });
  } catch (error) {
    console.error('Error re-running rules:', error);
    res.status(500).json({ error: 'Failed to re-run rules' });
  }
});

module.exports = router;
