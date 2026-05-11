const db = require('../db/queries');

const DESERT_DISTRICTS = ['Barmer', 'Bikaner', 'Churu', 'Jaisalmer', 'Jodhpur', 'Nagaur', 'Pali', 'Sikar', 'Sri Ganganagar', 'Hanumangarh'];
const TRIBAL_DISTRICTS = ['Banswara', 'Dungarpur', 'Pratapgarh', 'Udaipur', 'Rajsamand', 'Chittorgarh', 'Bhilwara'];

const BASE_WEIGHTS = {
  Health: 0.22,
  Education: 0.22,
  Water: 0.13,
  Sanitation: 0.10,
  Roads: 0.11,
  Electricity: 0.07,
  Agriculture: 0.07,
  Banking: 0.04,
  Housing: 0.08,
  Governance: 0.04,
  Environment: 0.02
};

function classifyZone(district) {
  if (DESERT_DISTRICTS.includes(district)) return 'DESERT';
  if (TRIBAL_DISTRICTS.includes(district)) return 'TRIBAL';
  return 'PLAINS';
}

function getWeightsForZone(zone, isUrban = false) {
  let weights = { ...BASE_WEIGHTS };

  if (isUrban) {
    weights.Agriculture = 0;
    weights.Housing += 0.02;
    weights.Governance += 0.04;
    weights.Sanitation += 0.01;
  } else {
    if (zone === 'DESERT') {
      weights.Health += 0.05;
      weights.Water += 0.05;
      // Redistribute from other sectors
      weights.Roads -= 0.03;
      weights.Agriculture -= 0.02;
    } else if (zone === 'TRIBAL') {
      weights.Health += 0.05;
      weights.Education += 0.05;
      // Redistribute from other sectors
      weights.Roads -= 0.04;
      weights.Agriculture -= 0.01;
    }
  }

  return weights;
}

function computeCNIForGP(gpId, gpData) {
  const aspirations = db.getAspirations({ gp: gpData.gp_eng });

  if (aspirations.length === 0) {
    return computeCNIFromBaseline(gpData);
  }

  // Count aspirations by sector
  const sectorCounts = {};
  const totalAccepted = aspirations.filter(a => ['ACCEPT', 'FUNDED'].includes(a.status)).length;
  const totalRejected = aspirations.filter(a => a.status === 'REJECT').length;
  const priority1Count = aspirations.filter(a => a.priority === 1).length;
  const unfundedCount = aspirations.filter(a => a.funded === 'NO').length;

  for (const aspiration of aspirations) {
    if (!sectorCounts[aspiration.sector]) {
      sectorCounts[aspiration.sector] = 0;
    }
    sectorCounts[aspiration.sector]++;
  }

  const totalAspirations = aspirations.length;

  // Calculate sector gap scores (0-100)
  const sectorGapScores = {};
  for (const sector of Object.keys(BASE_WEIGHTS)) {
    const count = sectorCounts[sector] || 0;
    sectorGapScores[sector] = Math.min(100, (count / Math.max(totalAspirations, 1)) * 100);
  }

  // Get weights for zone
  const weights = getWeightsForZone(gpData.zone, false);

  // Calculate weighted CNI
  let cni = 0;
  for (const sector of Object.keys(weights)) {
    cni += (sectorGapScores[sector] || 0) * weights[sector];
  }

  // Add pressure adjustments
  if (totalAccepted > 0) {
    cni += (unfundedCount / totalAccepted) * 10; // Unfunded Pressure
    cni += (priority1Count / totalAccepted) * 5;  // P1 Pressure
  }

  // Cap at 100
  cni = Math.min(100, cni);

  return cni;
}

function computeCNIFromBaseline(gpData) {
  // Compute from baseline coverage data
  let cni = 50; // Start with 50% baseline

  // Health score
  const healthCenter = gpData.health_center_type || '';
  if (!healthCenter || healthCenter.includes('SHC')) {
    cni += 15;
  } else if (healthCenter.includes('PHC')) {
    cni += 8;
  }

  // Water score
  const fhtc = gpData.fhtc_pct || 0;
  cni += (fhtc / 100) * 15;

  // Education (school coverage proxy)
  const schoolType = gpData.school_type || '';
  if (schoolType) {
    cni += 10;
  }

  // Cap at 100
  cni = Math.min(100, cni);

  return cni;
}

function getBandForCNI(cni) {
  if (cni >= 70) return 'CRITICAL';
  if (cni >= 40) return 'MODERATE';
  return 'ON TRACK';
}

function computeAllGPCNI() {
  const gps = db.getAllGPs();
  const results = [];

  for (const gp of gps) {
    const cni = computeCNIForGP(gp.gp_id, gp);
    const band = getBandForCNI(cni);

    db.updateGPCNI(gp.gp_id, cni, band);
    results.push({ gp_id: gp.gp_id, gp_eng: gp.gp_eng, cni_score: cni, cni_band: band });
  }

  return results;
}

module.exports = {
  classifyZone,
  computeCNIForGP,
  computeCNIFromBaseline,
  getBandForCNI,
  computeAllGPCNI,
  getWeightsForZone
};
