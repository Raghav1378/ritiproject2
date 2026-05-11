const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'manthaan.db');
let db = null;

function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) reject(err);
      
      db.run('PRAGMA foreign_keys = ON', (err) => {
        if (err) reject(err);

        db.exec(`
    CREATE TABLE IF NOT EXISTS gp_master (
      gp_id INTEGER PRIMARY KEY,
      district_eng TEXT,
      district_hi TEXT,
      block_eng TEXT,
      block_hi TEXT,
      gp_eng TEXT,
      gp_hi TEXT,
      village_count INTEGER,
      area_ha REAL,
      pop_census2011 INTEGER,
      pop_est2026 INTEGER,
      pop_male INTEGER,
      pop_female INTEGER,
      total_families INTEGER,
      bpl_families INTEGER,
      nfsa_families INTEGER,
      pucca_houses INTEGER,
      kachha_houses INTEGER,
      sarpanch_name TEXT,
      sarpanch_contact TEXT,
      emitra_available TEXT,
      emitra_distance_km REAL,
      police_station_distance_km REAL,
      lpg_distance_km REAL,
      data_quality_score REAL,
      fhtc_pct REAL,
      handpumps INTEGER,
      tubewells INTEGER,
      health_center_type TEXT,
      anemic_pregnant INTEGER,
      sam_children INTEGER,
      school_type TEXT,
      students_boys INTEGER,
      students_girls INTEGER,
      odf_status TEXT,
      total_waste_kg_day REAL,
      daily_electricity_hours REAL,
      bus_stand_distance_km REAL,
      shg_women INTEGER,
      lakhpati_didi INTEGER,
      total_farmers INTEGER,
      pm_kisan_count INTEGER,
      irrigation_pct REAL,
      zone TEXT,
      cni_score REAL DEFAULT 0,
      cni_band TEXT DEFAULT 'ON TRACK',
      lat REAL,
      lng REAL
    );

    CREATE TABLE IF NOT EXISTS ward_master (
      ward_id TEXT PRIMARY KEY,
      district TEXT,
      ulb TEXT,
      ward TEXT,
      pop_census2011 INTEGER,
      pop_est2026 INTEGER,
      pop_male INTEGER,
      pop_female INTEGER,
      total_households INTEGER,
      pucca_houses INTEGER,
      kachha_houses INTEGER,
      data_quality_score REAL,
      anemic_pregnant INTEGER,
      sam_children INTEGER,
      school_count INTEGER,
      water_connection_pct REAL,
      sewerage_pct REAL,
      odf_status TEXT,
      daily_electricity_hours REAL,
      zone TEXT DEFAULT 'URBAN',
      cni_score REAL DEFAULT 0,
      cni_band TEXT DEFAULT 'ON TRACK',
      lat REAL,
      lng REAL
    );

    CREATE TABLE IF NOT EXISTS aspirations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rajdhara_ref TEXT,
      district TEXT NOT NULL,
      block TEXT,
      gp TEXT NOT NULL,
      gp_id INTEGER REFERENCES gp_master(gp_id),
      ward_id TEXT REFERENCES ward_master(ward_id),
      area_type TEXT DEFAULT 'RURAL',
      sector TEXT NOT NULL,
      dept TEXT,
      item TEXT NOT NULL,
      priority INTEGER DEFAULT 1,
      qty_2030 INTEGER DEFAULT 0,
      qty_2035 INTEGER DEFAULT 0,
      qty_2047 INTEGER DEFAULT 0,
      funded TEXT DEFAULT 'NO',
      scheme TEXT,
      lat REAL,
      lng REAL,
      estimated_budget_2030 REAL DEFAULT 0,
      estimated_budget_2035 REAL DEFAULT 0,
      estimated_budget_2047 REAL DEFAULT 0,
      total_budget REAL DEFAULT 0,
      status TEXT DEFAULT 'PENDING',
      status_code TEXT,
      fast_track INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      message TEXT NOT NULL,
      context_snapshot TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS unit_costs (
      item_key TEXT PRIMARY KEY,
      item_hi TEXT,
      unit TEXT,
      unit_cost_min REAL,
      unit_cost_max REAL,
      scheme TEXT,
      sector TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_gp_district ON gp_master(district_eng);
    CREATE INDEX IF NOT EXISTS idx_gp_zone ON gp_master(zone);
    CREATE INDEX IF NOT EXISTS idx_gp_cni_band ON gp_master(cni_band);
    CREATE INDEX IF NOT EXISTS idx_ward_district ON ward_master(district);
    CREATE INDEX IF NOT EXISTS idx_aspiration_gp ON aspirations(gp);
    CREATE INDEX IF NOT EXISTS idx_aspiration_status ON aspirations(status);
    CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_history(session_id);
  `, (err) => {
          if (err) reject(err);
          seedUnitCosts(db, () => {
            resolve(db);
          });
        });
      });
    });
  });
}

function seedUnitCosts(db, callback) {
  const unitCosts = [
    { key: 'irrigation_pipeline', hi: 'सिंचाई पाइपलाइन', unit: 'km', min: 18000, max: 18000, scheme: 'PMKSY', sector: 'Agriculture' },
    { key: 'farm_pond', hi: 'फार्म पौंड (खेत तलाई)', unit: 'unit', min: 150000, max: 150000, scheme: 'PMKSY', sector: 'Agriculture' },
    { key: 'diggi', hi: 'डिग्गी निर्माण', unit: 'unit', min: 350000, max: 350000, scheme: 'PMKSY', sector: 'Agriculture' },
    { key: 'fencing', hi: 'खेतों पर तारबंदी', unit: 'km', min: 120000, max: 120000, scheme: 'State', sector: 'Agriculture' },
    { key: 'solar_pump', hi: 'सोलर पंप सेट', unit: 'unit', min: 250000, max: 250000, scheme: 'PM-KUSUM', sector: 'Agriculture' },
    { key: 'drip_sprinkler', hi: 'ड्रिप/स्प्रिंकलर संयंत्र', unit: 'ha', min: 30000, max: 30000, scheme: 'PMKSY-PDMC', sector: 'Agriculture' },
    { key: 'greenhouse', hi: 'ग्रीन हाउस', unit: 'sq.m', min: 1200, max: 1200, scheme: 'NHM-Horticulture', sector: 'Agriculture' },
    { key: 'vet_hospital', hi: 'नवीन पशुचिकित्सालय', unit: 'unit', min: 1500000, max: 1500000, scheme: 'NLM', sector: 'Agriculture' },
    { key: 'vet_sub_centre', hi: 'नवीन पशुचिकित्सा उप केंद्र', unit: 'unit', min: 250000, max: 250000, scheme: 'NLM', sector: 'Agriculture' },
    { key: 'anganwadi', hi: 'आंगनवाड़ी केंद्र भवन निर्माण', unit: 'unit', min: 500000, max: 500000, scheme: 'ICDS/WCD', sector: 'Education' },
    { key: 'iti', hi: 'नए राजकीय आईटीआई', unit: 'unit', min: 1000000, max: 2000000, scheme: 'MSDE', sector: 'Education' },
    { key: 'school_building', hi: 'विद्यालय भवन निर्माण', unit: 'unit', min: 1500000, max: 1500000, scheme: 'Samagra Shiksha', sector: 'Education' },
    { key: 'toilet', hi: 'शौचालय निर्माण', unit: 'unit', min: 100000, max: 200000, scheme: 'SBM', sector: 'Sanitation' },
    { key: 'road_light', hi: 'रोड लाइट', unit: 'unit', min: 15000, max: 25000, scheme: 'LSG Dept.', sector: 'Electricity' },
    { key: 'road', hi: 'सड़क निर्माण', unit: 'km', min: 6500000, max: 6500000, scheme: 'PWD/PMGSY', sector: 'Roads' },
    { key: 'community_hall', hi: 'सामुदायिक भवन', unit: 'unit', min: 2500000, max: 4000000, scheme: 'RGPSA', sector: 'Governance' },
    { key: 'stp', hi: 'सीवरेज ट्रीटमेंट प्लांट', unit: 'unit', min: 300000000, max: 300000000, scheme: 'AMRUT 2.0', sector: 'Sanitation' },
    { key: 'solid_waste', hi: 'सॉलिड वेस्ट प्रोसेसिंग प्लांट', unit: 'unit', min: 50000000, max: 200000000, scheme: 'SBM Phase II', sector: 'Sanitation' },
    { key: 'handpump', hi: 'नए हैंडपंप', unit: 'unit', min: 100000, max: 100000, scheme: 'JJM/PHED', sector: 'Water' },
    { key: 'tubewell', hi: 'नए ट्यूबवेल', unit: 'unit', min: 300000, max: 300000, scheme: 'JJM/PHED', sector: 'Water' },
    { key: 'tap_connection_rural', hi: 'पेयजल घरेलू नल कनेक्शन (ग्रामीण)', unit: 'unit', min: 8000, max: 8000, scheme: 'JJM', sector: 'Water' },
    { key: 'tap_connection_urban', hi: 'पेयजल घरेलू नल कनेक्शन (शहरी)', unit: 'unit', min: 15000, max: 15000, scheme: 'JJM', sector: 'Water' },
    { key: 'plantation', hi: 'वृक्षारोपण', unit: 'plant', min: 50, max: 80, scheme: 'Forest Dept.', sector: 'Environment' },
    { key: 'grid_400kv', hi: '400 केवी ग्रिड सब स्टेशन', unit: 'unit', min: 300000000, max: 300000000, scheme: 'Energy Dept.', sector: 'Electricity' },
    { key: 'grid_132kv', hi: '132 केवी ग्रिड सब स्टेशन', unit: 'unit', min: 40000000, max: 40000000, scheme: 'Energy Dept.', sector: 'Electricity' },
    { key: 'grid_33kv', hi: '33 केवी सब स्टेशन', unit: 'unit', min: 8000000, max: 8000000, scheme: 'Energy Dept.', sector: 'Electricity' },
    { key: 'cctv', hi: 'सीसीटीवी कैमरे', unit: 'unit', min: 150000, max: 150000, scheme: 'DoIT&C', sector: 'Governance' },
    { key: 'water_harvesting', hi: 'जल संग्रहण संरचना', unit: 'unit', min: 1000000, max: 5000000, scheme: 'PMKSY/MGNREGS', sector: 'Water' },
    { key: 'ayurveda', hi: 'नवीन आयुर्वेद औषधालय', unit: 'unit', min: 500000, max: 2000000, scheme: 'AYUSH Mission', sector: 'Health' },
    { key: 'shc', hi: 'नए उप स्वास्थ्य केंद्र', unit: 'unit', min: 2000000, max: 2000000, scheme: 'NHM', sector: 'Health' },
    { key: 'phc', hi: 'नए प्राथमिक स्वास्थ्य केंद्र', unit: 'unit', min: 10000000, max: 10000000, scheme: 'NHM', sector: 'Health' },
    { key: 'chc', hi: 'सामुदायिक स्वास्थ्य केंद्र', unit: 'unit', min: 50000000, max: 50000000, scheme: 'NHM', sector: 'Health' },
    { key: 'pmay', hi: 'PM/CM आवास योजना (ग्रामीण)', unit: 'unit', min: 260000, max: 260000, scheme: 'PMAYG', sector: 'Housing' },
    { key: 'pacs', hi: 'PACS का गठन', unit: 'unit', min: 1000000, max: 1000000, scheme: 'Cooperative Dept.', sector: 'Banking' },
    { key: 'police_post', hi: 'नवीन पुलिस चौकी', unit: 'unit', min: 25000000, max: 25000000, scheme: 'Home Dept.', sector: 'Governance' },
    { key: 'tourism', hi: 'पर्यटन स्थल विकास', unit: 'unit', min: 1000000, max: 5000000, scheme: 'Tourism Dept.', sector: 'Environment' },
  ];

  const insertCost = db.prepare(`
    INSERT OR REPLACE INTO unit_costs (item_key, item_hi, unit, unit_cost_min, unit_cost_max, scheme, sector)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  let inserted = 0;
  unitCosts.forEach(cost => {
    insertCost.run(cost.key, cost.hi, cost.unit, cost.min, cost.max, cost.scheme, cost.sector);
    inserted++;
  });

  console.log(`Seeded ${inserted} unit cost items`);
  callback();
}

function getDatabase() {
  return db;
}

module.exports = {
  initializeDatabase,
  getDatabase,
  DB_PATH,
  seedUnitCosts
};