const express = require('express');
const router = express.Router();
const db = require('../db/queries');

// GET /api/gps?district=&zone=&band=&search=&limit=&offset=
router.get('/', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    
    const filters = {
      district: req.query.district,
      zone: req.query.zone,
      band: req.query.band,
      search: req.query.search,
      limit,
      offset
    };
    
    db.getGPs(filters, (err, gps) => {
      if (err) {
        console.error('Error fetching GPs:', err);
        return res.status(500).json({ error: 'Failed to fetch GPs' });
      }
      
      db.getGPCount(filters, (err, total) => {
        if (err) {
          console.error('Error fetching GP count:', err);
          return res.status(500).json({ error: 'Failed to fetch GP count' });
        }
        
        res.json({
          data: gps,
          total,
          limit,
          offset,
          pages: Math.ceil(total / limit)
        });
      });
    });
  } catch (error) {
    console.error('Error fetching GPs:', error);
    res.status(500).json({ error: 'Failed to fetch GPs' });
  }
});

// GET /api/gps/:gp_id
router.get('/:gpId', (req, res) => {
  try {
    db.getGPById(parseInt(req.params.gpId), (err, gp) => {
      if (err) {
        console.error('Error fetching GP:', err);
        return res.status(500).json({ error: 'Failed to fetch GP' });
      }
      if (!gp) {
        return res.status(404).json({ error: 'GP not found' });
      }
      res.json(gp);
    });
  } catch (error) {
    console.error('Error fetching GP:', error);
    res.status(500).json({ error: 'Failed to fetch GP' });
  }
});

module.exports = router;
