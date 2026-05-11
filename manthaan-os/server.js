const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { initializeDatabase, seedUnitCosts } = require('./db/schema');
const { runIngestion } = require('./scripts/ingest');
const { getAllGPs } = require('./db/queries');
const CNI = require('./engine/cni');

// Import routes
const gpsRouter = require('./routes/gps');
const wardsRouter = require('./routes/wards');
const aspirationsRouter = require('./routes/aspirations');
const statsRouter = require('./routes/stats');
const talkToDataRouter = require('./routes/talk-to-data');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize database on startup
console.log('Initializing Manthaan OS...');
initializeDatabase()
  .then(db => {
    console.log('✓ Database initialized');

    // Check if data needs to be ingested
    getAllGPs((err, gps) => {
      if (err) {
        console.error('Error checking GPs:', err);
        process.exit(1);
      }
      if (gps.length === 0) {
        console.log('Database is empty. Running initial ingestion...');
        try {
          runIngestion();
        } catch (error) {
          console.warn('Ingestion incomplete (data files may not be available yet):', error.message);
        }
      } else {
        console.log(`✓ Database has ${gps.length} GPs`);
      }
      // Start server after checking
      startServer();
    });
  })
  .catch(error => {
    console.error('Error initializing database:', error);
    process.exit(1);
  });

function startServer() {
  // API Routes
  app.get('/api/districts', (req, res) => {
    const db = require('./db/queries');
    try {
      const districts = db.getDistricts();
      res.json(districts);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  app.use('/api/gps', gpsRouter);
  app.use('/api/wards', wardsRouter);
  app.use('/api/aspirations', aspirationsRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/talk-to-data', talkToDataRouter);

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', message: 'Manthaan OS is running' });
  });

  // Serve frontend
  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Error handler
  app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  // Start server
  app.listen(PORT, () => {
    console.log(`\n=== Manthaan OS Running ===`);
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`API Documentation: http://localhost:${PORT}/api/`);
    console.log(`=====================================\n`);
  });
}
