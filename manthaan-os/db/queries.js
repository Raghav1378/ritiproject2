const sqlite3 = require('sqlite3').verbose();
const path = require('path');

let dbInstance = null;

function getDB() {
  if (!dbInstance) {
    dbInstance = new sqlite3.Database(path.resolve(__dirname, '..', 'manthaan.db'));
    dbInstance.run('PRAGMA foreign_keys = ON');
  }
  return dbInstance;
}

// GP Master queries
function getGPById(gpId, callback) {
  const db = getDB();
  db.get('SELECT * FROM gp_master WHERE gp_id = ?', [gpId], callback);
}

function getGPs(filters = {}, callback) {
  const db = getDB();
  let query = 'SELECT * FROM gp_master';
  const params = [];
  const whereClauses = [];

  if (filters.district) {
    whereClauses.push('district_eng = ?');
    params.push(filters.district);
  }
  if (filters.zone) {
    whereClauses.push('zone = ?');
    params.push(filters.zone);
  }
  if (filters.band) {
    whereClauses.push('cni_band = ?');
    params.push(filters.band);
  }
  if (filters.search) {
    whereClauses.push('(gp_eng LIKE ? OR gp_hi LIKE ? OR district_eng LIKE ?)');
    const searchTerm = `%${filters.search}%`;
    params.push(searchTerm, searchTerm, searchTerm);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  query += ' ORDER BY cni_score DESC';

  if (filters.limit !== undefined && filters.offset !== undefined) {
    query += ' LIMIT ? OFFSET ?';
    params.push(filters.limit, filters.offset);
  }

  db.all(query, params, callback);
}

function getGPCount(filters = {}, callback) {
  const db = getDB();
  let query = 'SELECT COUNT(*) as count FROM gp_master';
  const params = [];
  const whereClauses = [];

  if (filters.district) {
    whereClauses.push('district_eng = ?');
    params.push(filters.district);
  }
  if (filters.zone) {
    whereClauses.push('zone = ?');
    params.push(filters.zone);
  }
  if (filters.band) {
    whereClauses.push('cni_band = ?');
    params.push(filters.band);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  db.get(query, params, (err, row) => {
    callback(err, row ? row.count : 0);
  });
}

function getDistricts(callback) {
  const db = getDB();
  db.all(`
    SELECT DISTINCT district_eng as district,
           COUNT(*) as gp_count,
           COALESCE(AVG(cni_score), 0) as avg_cni
    FROM gp_master
    GROUP BY district_eng
    ORDER BY avg_cni DESC
  `, [], callback);
}

// Ward Master queries
function getWardById(wardId, callback) {
  const db = getDB();
  db.get('SELECT * FROM ward_master WHERE ward_id = ?', [wardId], callback);
}

function getWards(filters = {}, callback) {
  const db = getDB();
  let query = 'SELECT * FROM ward_master';
  const params = [];
  const whereClauses = [];

  if (filters.district) {
    whereClauses.push('district = ?');
    params.push(filters.district);
  }
  if (filters.ulb) {
    whereClauses.push('ulb = ?');
    params.push(filters.ulb);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  query += ' ORDER BY cni_score DESC';

  if (filters.limit !== undefined && filters.offset !== undefined) {
    query += ' LIMIT ? OFFSET ?';
    params.push(filters.limit, filters.offset);
  }

  db.all(query, params, callback);
}

// Aspirations queries
function getAspirations(filters = {}, callback) {
  const db = getDB();
  let query = 'SELECT * FROM aspirations';
  const params = [];
  const whereClauses = [];

  if (filters.gp) {
    whereClauses.push('gp = ?');
    params.push(filters.gp);
  }
  if (filters.district) {
    whereClauses.push('district = ?');
    params.push(filters.district);
  }
  if (filters.sector) {
    whereClauses.push('sector = ?');
    params.push(filters.sector);
  }
  if (filters.status) {
    whereClauses.push('status = ?');
    params.push(filters.status);
  }
  if (filters.funded) {
    whereClauses.push('funded = ?');
    params.push(filters.funded);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  if (filters.limit !== undefined && filters.offset !== undefined) {
    query += ' LIMIT ? OFFSET ?';
    params.push(filters.limit, filters.offset);
  }

  db.all(query, params, callback);
}

function createAspiration(aspiration, callback) {
  const db = getDB();
  const cols = Object.keys(aspiration);
  const vals = Object.values(aspiration);
  const placeholders = cols.map(() => '?').join(', ');

  const query = `INSERT INTO aspirations (${cols.join(', ')}) VALUES (${placeholders})`;
  db.run(query, vals, function(err) {
    callback(err, this ? this.lastID : null);
  });
}

function updateAspiration(id, updates, callback) {
  const db = getDB();
  const setClauses = Object.keys(updates).map(key => `${key} = ?`);
  const values = Object.values(updates);
  values.push(id);

  const query = `UPDATE aspirations SET ${setClauses.join(', ')} WHERE id = ?`;
  db.run(query, values, callback);
}

function getAspirationStats(filters = {}, callback) {
  const db = getDB();
  let query = `
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN funded='YES' THEN 1 ELSE 0 END) as funded_count,
      SUM(CASE WHEN status='REJECT' THEN 1 ELSE 0 END) as rejected_count,
      SUM(CASE WHEN status='REVIEW' THEN 1 ELSE 0 END) as review_count,
      SUM(CASE WHEN status='ACCEPT' THEN 1 ELSE 0 END) as accept_count,
      SUM(total_budget) as total_budget_rs
    FROM aspirations`;
  const params = [];
  const whereClauses = [];

  if (filters.gp) {
    whereClauses.push('gp = ?');
    params.push(filters.gp);
  }
  if (filters.district) {
    whereClauses.push('district = ?');
    params.push(filters.district);
  }
  if (filters.sector) {
    whereClauses.push('sector = ?');
    params.push(filters.sector);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  db.get(query, params, (err, row) => {
    callback(err, row || { total: 0, funded_count: 0, rejected_count: 0, review_count: 0, accept_count: 0, total_budget_rs: 0 });
  });
}

// Unit Costs queries
function getUnitCost(itemKey, callback) {
  const db = getDB();
  db.get('SELECT * FROM unit_costs WHERE item_key = ?', [itemKey], callback);
}

function getAllUnitCosts(callback) {
  const db = getDB();
  db.all('SELECT * FROM unit_costs', [], callback);
}

// Chat History queries
function saveChatMessage(sessionId, role, message, contextSnapshot, callback) {
  const db = getDB();
  const query = `
    INSERT INTO chat_history (session_id, role, message, context_snapshot)
    VALUES (?, ?, ?, ?)
  `;
  db.run(query, [sessionId, role, message, JSON.stringify(contextSnapshot)], callback);
}

function getChatHistory(sessionId, limit = 50, callback) {
  const db = getDB();
  db.all(`
    SELECT * FROM chat_history
    WHERE session_id = ?
    ORDER BY created_at DESC
    LIMIT ?
  `, [sessionId, limit], callback);
}

// Statistics queries
function getSummaryStats(filters = {}, callback) {
  const db = getDB();
  let query = `
    SELECT
      COUNT(*) as total_gps,
      COALESCE(AVG(cni_score), 0) as avg_cni,
      SUM(CASE WHEN cni_band='CRITICAL' THEN 1 ELSE 0 END) as critical_count,
      SUM(CASE WHEN cni_band='MODERATE' THEN 1 ELSE 0 END) as moderate_count,
      SUM(CASE WHEN cni_band='ON TRACK' THEN 1 ELSE 0 END) as on_track_count,
      SUM(pop_est2026) as total_population,
      COALESCE(AVG(fhtc_pct), 0) as avg_fhtc
    FROM gp_master`;
  const params = [];
  const whereClauses = [];

  if (filters.district) {
    whereClauses.push('district_eng = ?');
    params.push(filters.district);
  }
  if (filters.zone) {
    whereClauses.push('zone = ?');
    params.push(filters.zone);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  db.get(query, params, callback);
}

function getWaterStats(filters = {}, callback) {
  const db = getDB();
  let query = `
    SELECT
      COALESCE(AVG(fhtc_pct), 0) as avg_fhtc,
      SUM(handpumps) as total_handpumps,
      SUM(tubewells) as total_tubewells
    FROM gp_master`;
  const params = [];
  const whereClauses = [];

  if (filters.district) {
    whereClauses.push('district_eng = ?');
    params.push(filters.district);
  }
  if (filters.zone) {
    whereClauses.push('zone = ?');
    params.push(filters.zone);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  db.get(query, params, callback);
}

function getHealthStats(filters = {}, callback) {
  const db = getDB();
  let query = `
    SELECT
      SUM(CASE WHEN health_center_type LIKE '%CHC%' THEN 1 ELSE 0 END) as chc_count,
      SUM(CASE WHEN health_center_type LIKE '%PHC%' THEN 1 ELSE 0 END) as phc_count,
      SUM(CASE WHEN health_center_type LIKE '%SHC%' THEN 1 ELSE 0 END) as shc_count,
      SUM(COALESCE(sam_children, 0)) as total_sam,
      SUM(COALESCE(anemic_pregnant, 0)) as total_anemic
    FROM gp_master`;
  const params = [];
  const whereClauses = [];

  if (filters.district) {
    whereClauses.push('district_eng = ?');
    params.push(filters.district);
  }
  if (filters.zone) {
    whereClauses.push('zone = ?');
    params.push(filters.zone);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  db.get(query, params, callback);
}

function getTopCriticalGPs(filters = {}, limit = 10, callback) {
  const db = getDB();
  let query = `
    SELECT gp_eng, district_eng, block_eng, cni_score, cni_band, pop_est2026
    FROM gp_master
    WHERE cni_band='CRITICAL'`;
  const params = [];

  if (filters.district) {
    query += ' AND district_eng = ?';
    params.push(filters.district);
  }
  if (filters.zone) {
    query += ' AND zone = ?';
    params.push(filters.zone);
  }

  query += ' ORDER BY cni_score DESC LIMIT ?';
  params.push(limit);

  db.all(query, params, callback);
}

function getZoneBreakdown(filters = {}, callback) {
  const db = getDB();
  let query = `
    SELECT zone,
           COUNT(*) as gp_count,
           COALESCE(AVG(cni_score), 0) as avg_cni
    FROM gp_master`;
  const params = [];
  const whereClauses = [];

  if (filters.district) {
    whereClauses.push('district_eng = ?');
    params.push(filters.district);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  query += ' GROUP BY zone';

  db.all(query, params, callback);
}

function getDistrictBreakdown(filters = {}, callback) {
  const db = getDB();
  let query = `
    SELECT district_eng as district,
           COUNT(*) as gp_count,
           COALESCE(AVG(cni_score), 0) as avg_cni,
           SUM(pop_est2026) as total_pop
    FROM gp_master`;
  const params = [];
  const whereClauses = [];

  if (filters.zone) {
    whereClauses.push('zone = ?');
    params.push(filters.zone);
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }

  query += ' GROUP BY district_eng ORDER BY avg_cni DESC';

  db.all(query, params, callback);
}

function updateGPCNI(gpId, cniScore, cniBand, callback) {
  const db = getDB();
  db.run(`
    UPDATE gp_master
    SET cni_score = ?, cni_band = ?
    WHERE gp_id = ?
  `, [cniScore, cniBand, gpId], callback);
}

function getAllGPs(callback) {
  const db = getDB();
  db.all('SELECT * FROM gp_master', [], callback);
}

function insertGP(gpData, callback) {
  const db = getDB();
  const cols = Object.keys(gpData);
  const placeholders = cols.map(() => '?').join(', ');
  const query = `INSERT OR REPLACE INTO gp_master (${cols.join(', ')}) VALUES (${placeholders})`;
  db.run(query, Object.values(gpData), callback);
}

function insertWard(wardData, callback) {
  const db = getDB();
  const cols = Object.keys(wardData);
  const placeholders = cols.map(() => '?').join(', ');
  const query = `INSERT OR REPLACE INTO ward_master (${cols.join(', ')}) VALUES (${placeholders})`;
  db.run(query, Object.values(wardData), callback);
}

module.exports = {
  getDB,
  getGPById,
  getGPs,
  getGPCount,
  getDistricts,
  getWardById,
  getWards,
  getAspirations,
  createAspiration,
  updateAspiration,
  getAspirationStats,
  getUnitCost,
  getAllUnitCosts,
  saveChatMessage,
  getChatHistory,
  getSummaryStats,
  getWaterStats,
  getHealthStats,
  getTopCriticalGPs,
  getZoneBreakdown,
  getDistrictBreakdown,
  updateGPCNI,
  getAllGPs,
  insertGP,
  insertWard
};
