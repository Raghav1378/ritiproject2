const db = require('../db/queries');
const BudgetCalculator = require('./budget');

const FAST_TRACK_SECTORS = ['Health', 'Water', 'Sanitation', 'स्वास्थ्य', 'जल', 'स्वच्छता'];
const budgetCalc = new BudgetCalculator();

function applyRules(record, seenAspirations = new Set()) {
  // R1 — Data Integrity
  if (!record.district || !record.gp || !record.item) {
    return { status: 'REJECT', code: 'R1-NULL' };
  }

  const hasQty = (record.qty_2030 || 0) + (record.qty_2035 || 0) + (record.qty_2047 || 0) > 0;
  if (!hasQty) {
    return { status: 'REJECT', code: 'R1-ZERQTY' };
  }

  // R2 — GIS Coordinate Validation (Rajasthan bounds)
  if (!record.lat || !record.lng) {
    return { status: 'REVIEW', code: 'R2-NOGIS' };
  }
  if (record.lat < 23 || record.lat > 30 || record.lng < 69 || record.lng > 79) {
    return { status: 'REJECT', code: 'R2-BADGIS' };
  }

  // R3 — Population Norm (1 facility per 5000 population)
  const gpList = db.getGPs({ district: record.district, search: record.gp });
  if (gpList.length === 0) {
    return { status: 'REVIEW', code: 'R3-NOGP' };
  }

  const gp = gpList[0];
  const pop = gp.pop_est2026 || 5000;
  const norm = Math.ceil(pop / 5000) + 1;
  if ((record.qty_2030 || 0) > norm) {
    return { status: 'REJECT', code: 'R3-EXCESS' };
  }

  // R4 — Scheme Availability
  if (record.funded === 'YES' && !record.scheme) {
    return { status: 'REVIEW', code: 'R4-NOSCM' };
  }

  // R5 — Priority Alignment
  if (record.priority === 0 && (record.qty_2030 || 0) > 0) {
    return { status: 'REVIEW', code: 'R5-P0Y30' };
  }

  // R6 — Budget Ceiling (Rs 50 Crore)
  const budgetInfo = budgetCalc.computeBudget(record);
  if (budgetInfo.total > 500000000) {
    return { status: 'REVIEW', code: 'R6-BIGBGT' };
  }

  // R7 — Duplicate Detection
  const dupKey = `${record.gp}|${record.item}`;
  if (seenAspirations.has(dupKey)) {
    return { status: 'REVIEW', code: 'R7-DUPL' };
  }
  seenAspirations.add(dupKey);

  // R8 — Fast-Track for critical sectors
  const fastTrack = FAST_TRACK_SECTORS.some(s => 
    record.sector && record.sector.toLowerCase().includes(s.toLowerCase())
  );

  // Final status
  if (record.funded === 'YES') {
    return { status: 'FUNDED', code: null, fastTrack: fastTrack ? 1 : 0 };
  }

  return { status: 'ACCEPT', code: null, fastTrack: fastTrack ? 1 : 0 };
}

function runRulesOnRecord(record) {
  const ruleResult = applyRules(record);
  const budgetInfo = budgetCalc.computeBudget(record);

  return {
    ...record,
    status: ruleResult.status,
    status_code: ruleResult.code,
    fast_track: ruleResult.fastTrack || 0,
    estimated_budget_2030: budgetInfo.estimated_budget_2030,
    estimated_budget_2035: budgetInfo.estimated_budget_2035,
    estimated_budget_2047: budgetInfo.estimated_budget_2047,
    total_budget: budgetInfo.total
  };
}

module.exports = {
  applyRules,
  runRulesOnRecord
};
