const express = require('express');
const router = express.Router();
const db = require('../db/queries');

// GET /api/districts
router.get('/districts', (req, res) => {
  try {
    const districts = db.getDistricts();
    res.json(districts);
  } catch (error) {
    console.error('Error fetching districts:', error);
    res.status(500).json({ error: 'Failed to fetch districts' });
  }
});

// GET /api/stats/summary
router.get('/summary', (req, res) => {
  try {
    const filters = {};
    if (req.query.district) filters.district = req.query.district;
    if (req.query.zone) filters.zone = req.query.zone;
    
    const summary = db.getSummaryStats(filters);
    const waterStats = db.getWaterStats(filters);
    const healthStats = db.getHealthStats(filters);
    const topCriticalGPs = db.getTopCriticalGPs(filters, 5);
    const districtBreakdown = db.getDistrictBreakdown(filters);
    const zoneBreakdown = db.getZoneBreakdown(filters);
    const aspirationStats = db.getAspirationStats(filters);
    
    res.json({
      summary,
      water_stats: waterStats,
      health_stats: healthStats,
      top_critical_gps: topCriticalGPs,
      district_breakdown: districtBreakdown,
      zone_breakdown: zoneBreakdown,
      aspiration_stats: aspirationStats
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// GET /api/stats/sectors
router.get('/sectors', (req, res) => {
  try {
    const sectors = [
      { sector: 'Health', weight: 0.22 },
      { sector: 'Education', weight: 0.22 },
      { sector: 'Water', weight: 0.13 },
      { sector: 'Sanitation', weight: 0.10 },
      { sector: 'Roads', weight: 0.11 },
      { sector: 'Electricity', weight: 0.07 },
      { sector: 'Agriculture', weight: 0.07 },
      { sector: 'Banking', weight: 0.04 },
      { sector: 'Housing', weight: 0.08 },
      { sector: 'Governance', weight: 0.04 },
      { sector: 'Environment', weight: 0.02 }
    ];
    res.json(sectors);
  } catch (error) {
    console.error('Error fetching sectors:', error);
    res.status(500).json({ error: 'Failed to fetch sector weights' });
  }
});

// GET /api/stats/cni/top?n=20&band=CRITICAL
router.get('/cni/top', (req, res) => {
  try {
    const limit = req.query.n || 20;
    const filters = {};
    if (req.query.band) filters.band = req.query.band;
    if (req.query.district) filters.district = req.query.district;
    
    const topGPs = db.getTopCriticalGPs(filters, limit);
    res.json(topGPs);
  } catch (error) {
    console.error('Error fetching top CNIs:', error);
    res.status(500).json({ error: 'Failed to fetch top CNIs' });
  }
});

// GET /api/stats/cni/district/:district
router.get('/cni/district/:district', (req, res) => {
  try {
    const gps = db.getGPs({ district: req.params.district, limit: 1000, offset: 0 });
    const sorted = gps.sort((a, b) => (b.cni_score || 0) - (a.cni_score || 0));
    res.json(sorted);
  } catch (error) {
    console.error('Error fetching district CNI:', error);
    res.status(500).json({ error: 'Failed to fetch district CNI data' });
  }
});

module.exports = router;
