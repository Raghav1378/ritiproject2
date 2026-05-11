const path = require('path');
const XLSX = require('xlsx');
const { initializeDatabase, seedUnitCosts } = require('../db/schema');
const { insertGP, insertWard, updateGPCNI } = require('../db/queries');
const CNI = require('../engine/cni');

const DESERT_DISTRICTS = ['Barmer', 'Bikaner', 'Churu', 'Jaisalmer', 'Jodhpur', 'Nagaur', 'Pali', 'Sikar', 'Sri Ganganagar', 'Hanumangarh'];
const TRIBAL_DISTRICTS = ['Banswara', 'Dungarpur', 'Pratapgarh', 'Udaipur', 'Rajsamand', 'Chittorgarh', 'Bhilwara'];

function classifyZone(district) {
  if (DESERT_DISTRICTS.includes(district)) return 'DESERT';
  if (TRIBAL_DISTRICTS.includes(district)) return 'TRIBAL';
  return 'PLAINS';
}

function ingestRuralGPs() {
  const filePath = path.join(__dirname, '../data/Rural_GP_Clean_v5_Complete.xlsx');
  
  try {
    console.log('Reading Rural_GP_Clean_v5_Complete.xlsx...');
    const workbook = XLSX.readFile(filePath);
    
    // Read GP Master sheet
    const gpSheet = workbook.Sheets['14_GP_Master_LGD'] || workbook.SheetNames[0];
    const gpData = XLSX.utils.sheet_to_json(workbook.Sheets[gpSheet]);
    
    console.log(`Found ${gpData.length} rural GPs`);
    
    let ingestCount = 0;
    for (const row of gpData) {
      try {
        const district = row['District'] || row['district_eng'] || row['DISTRICT'];
        
        const gpRecord = {
          gp_id: row['GP_ID'] || row['gp_id'] || Math.random() * 100000,
          district_eng: district,
          district_hi: row['District_HI'] || '',
          block_eng: row['Block'] || row['block_eng'] || '',
          block_hi: row['Block_HI'] || '',
          gp_eng: row['GP_Name'] || row['gp_eng'] || '',
          gp_hi: row['GP_Name_HI'] || row['gp_hi'] || '',
          village_count: parseInt(row['Villages']) || 0,
          area_ha: parseFloat(row['Area_km2']) || 0,
          pop_census2011: parseInt(row['Population_2011']) || 0,
          pop_est2026: parseInt(row['Population_2026']) || parseInt(row['Population_2011']) || 0,
          pop_male: parseInt(row['Male_Population']) || 0,
          pop_female: parseInt(row['Female_Population']) || 0,
          total_families: parseInt(row['Total_Families']) || 0,
          bpl_families: parseInt(row['BPL_Families']) || 0,
          nfsa_families: parseInt(row['NFSA_Families']) || 0,
          pucca_houses: parseInt(row['Pucca_Houses']) || 0,
          kachha_houses: parseInt(row['Kachha_Houses']) || 0,
          sarpanch_name: row['Sarpanch_Name'] || '',
          sarpanch_contact: row['Sarpanch_Contact'] || '',
          emitra_available: row['eMitra_Available'] || 'NO',
          emitra_distance_km: parseFloat(row['eMitra_Distance_km']) || 0,
          police_station_distance_km: parseFloat(row['PoliceStation_Distance_km']) || 0,
          lpg_distance_km: parseFloat(row['LPG_Distance_km']) || 0,
          data_quality_score: parseFloat(row['Data_Quality_Score']) || 0,
          fhtc_pct: parseFloat(row['FHTC_Percent']) || 0,
          handpumps: parseInt(row['Handpumps']) || 0,
          tubewells: parseInt(row['Tubewells']) || 0,
          health_center_type: row['Health_Center_Type'] || '',
          anemic_pregnant: parseInt(row['Anemic_Pregnant']) || 0,
          sam_children: parseInt(row['SAM_Children']) || 0,
          school_type: row['School_Type'] || '',
          students_boys: parseInt(row['Students_Boys']) || 0,
          students_girls: parseInt(row['Students_Girls']) || 0,
          odf_status: row['ODF_Status'] || 'NO',
          total_waste_kg_day: parseFloat(row['Total_Waste_kg_day']) || 0,
          daily_electricity_hours: parseFloat(row['Electricity_Hours']) || 0,
          bus_stand_distance_km: parseFloat(row['BusStand_Distance_km']) || 0,
          shg_women: parseInt(row['SHG_Women']) || 0,
          lakhpati_didi: parseInt(row['Lakhpati_Didi']) || 0,
          total_farmers: parseInt(row['Total_Farmers']) || 0,
          pm_kisan_count: parseInt(row['PM_Kisan_Count']) || 0,
          irrigation_pct: parseFloat(row['Irrigation_Percent']) || 0,
          zone: classifyZone(district),
          cni_score: 0,
          cni_band: 'ON TRACK'
        };
        
        insertGP(gpRecord);
        ingestCount++;
        
        if (ingestCount % 1000 === 0) {
          console.log(`  Ingested ${ingestCount} GPs...`);
        }
      } catch (e) {
        // Skip malformed rows
      }
    }
    
    console.log(`✓ Ingested ${ingestCount} rural GPs`);
    return ingestCount;
  } catch (error) {
    console.error('Error ingesting rural GPs:', error.message);
    return 0;
  }
}

function ingestUrbanWards() {
  const filePath = path.join(__dirname, '../data/Urban_Ward_Clean_v4_Complete.xlsx');
  
  try {
    console.log('Reading Urban_Ward_Clean_v4_Complete.xlsx...');
    const workbook = XLSX.readFile(filePath);
    
    const wardSheet = workbook.SheetNames[0];
    const wardData = XLSX.utils.sheet_to_json(workbook.Sheets[wardSheet]);
    
    console.log(`Found ${wardData.length} urban wards`);
    
    let ingestCount = 0;
    for (const row of wardData) {
      try {
        const wardId = `${row['District'] || row['district']}|${row['ULB'] || row['ulb']}|${row['Ward'] || row['ward']}`;
        
        const wardRecord = {
          ward_id: wardId,
          district: row['District'] || row['district'] || '',
          ulb: row['ULB'] || row['ulb'] || '',
          ward: row['Ward'] || row['ward'] || '',
          pop_census2011: parseInt(row['Population_2011']) || 0,
          pop_est2026: parseInt(row['Population_2026']) || parseInt(row['Population_2011']) || 0,
          pop_male: parseInt(row['Male_Population']) || 0,
          pop_female: parseInt(row['Female_Population']) || 0,
          total_households: parseInt(row['Total_Households']) || 0,
          pucca_houses: parseInt(row['Pucca_Houses']) || 0,
          kachha_houses: parseInt(row['Kachha_Houses']) || 0,
          data_quality_score: parseFloat(row['Data_Quality_Score']) || 0,
          anemic_pregnant: parseInt(row['Anemic_Pregnant']) || 0,
          sam_children: parseInt(row['SAM_Children']) || 0,
          school_count: parseInt(row['School_Count']) || 0,
          water_connection_pct: parseFloat(row['Water_Connection_Percent']) || 0,
          sewerage_pct: parseFloat(row['Sewerage_Percent']) || 0,
          odf_status: row['ODF_Status'] || 'NO',
          daily_electricity_hours: parseFloat(row['Electricity_Hours']) || 0,
          zone: 'URBAN',
          cni_score: 0,
          cni_band: 'ON TRACK'
        };
        
        insertWard(wardRecord);
        ingestCount++;
        
        if (ingestCount % 500 === 0) {
          console.log(`  Ingested ${ingestCount} wards...`);
        }
      } catch (e) {
        // Skip malformed rows
      }
    }
    
    console.log(`✓ Ingested ${ingestCount} urban wards`);
    return ingestCount;
  } catch (error) {
    console.error('Error ingesting urban wards:', error.message);
    return 0;
  }
}

async function runIngestion() {
  console.log('=== Manthaan OS Database Ingestion ===\n');
  
  try {
    // Initialize database and wait for promise
    const db = await initializeDatabase();
    console.log('✓ Database initialized and seeded\n');
    
    // Ingest data
    const gpCount = ingestRuralGPs();
    const wardCount = ingestUrbanWards();
    
    // Compute CNI
    console.log('\nComputing CNI scores...');
    CNI.computeAllGPCNI();
    console.log('✓ CNI scores computed\n');
    
    console.log(`=== Ingestion Complete ===`);
    console.log(`Total Rural GPs: ${gpCount}`);
    console.log(`Total Urban Wards: ${wardCount}`);
    console.log('Database is ready for use!');
  } catch (error) {
    console.error('Failed to run ingestion:', error);
  }
}

// Run if called directly
if (require.main === module) {
  runIngestion().catch(console.error);
}

module.exports = { runIngestion, ingestRuralGPs, ingestUrbanWards };
