const express = require('express');
const router = express.Router();
const db = require('../db/queries');

// GET /api/wards?district=&ulb=&limit=&offset=
router.get('/', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    
    const filters = {
      district: req.query.district,
      ulb: req.query.ulb,
      limit,
      offset
    };
    
    const wards = db.getWards(filters);
    res.json({
      data: wards,
      limit,
      offset
    });
  } catch (error) {
    console.error('Error fetching wards:', error);
    res.status(500).json({ error: 'Failed to fetch wards' });
  }
});

// GET /api/wards/:ward_id
router.get('/:wardId', (req, res) => {
  try {
    const ward = db.getWardById(req.params.wardId);
    if (!ward) {
      return res.status(404).json({ error: 'Ward not found' });
    }
    res.json(ward);
  } catch (error) {
    console.error('Error fetching ward:', error);
    res.status(500).json({ error: 'Failed to fetch ward' });
  }
});

module.exports = router;
