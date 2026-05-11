# Manthaan OS - Viksit Rajasthan @ 2047
## Planning Intelligence Platform

A sovereign AI planning intelligence system for the Government of Rajasthan, built on Node.js + SQLite with Gemini AI integration.

---

## Quick Start

### 1. Install Dependencies
```bash
cd manthaan-os
npm install
```

### 2. Configure API Keys
Create a `.env` file in the root directory:
```
GEMINI_API_KEY=your_google_gemini_api_key_here
PORT=3000
```

Get your API key from [Google AI Studio](https://aistudio.google.com/app/apikey)

### 3. Start the Server
```bash
npm start
```

The system will automatically:
- Initialize the SQLite database
- Ingest data from Excel files (if empty)
- Compute CNI scores for all GPs
- Start the server on http://localhost:3000

### 4. Access the Platform
Open http://localhost:3000 in your browser

---

## Features

### Core Modules

#### 1. **Dashboard** 
- KPI cards (Total GPs, Critical/Moderate/On Track counts, Average CNI, FHTC coverage)
- Bar chart of top 10 districts by CNI score
- Real-time statistics

#### 2. **GIS Map**
- Interactive Leaflet.js map of Rajasthan
- Circle markers for all GPs, color-coded by CNI band
- District, zone, and band filters
- Popup details on click

#### 3. **Rural GPs Panel**
- Searchable table of 14,403+ rural GPs
- Filters: District, Block, Zone, CNI Band
- Sortable columns
- Pagination (50 per page)
- Details drawer

#### 4. **Urban Wards Panel**
- Table of urban wards
- District and ULB filters
- Structured data view

#### 5. **Aspirations Management**
- CSV upload interface
- Automatic rule engine processing (8 rules)
- Results table with status breakdown
- Color-coded status indicators

#### 6. **Talk to Data** (PRIMARY AI FEATURE)
- Natural language interface powered by Gemini AI
- Bilingual support (Hindi & English)
- Context-aware responses using live database queries
- Quick query chips
- Session persistence
- Optional district/zone filtering
- No-context detection with user-friendly messages

#### 7. **CNI Rankings**
- Leaderboard of GPs/Wards sorted by CNI score
- Color-coded bands (CRITICAL/MODERATE/ON TRACK)
- CSV export

---

## Architecture

### Backend
- **Express.js** REST API on port 3000
- **SQLite** (better-sqlite3) - local database, zero config
- **Gemini API** for AI-powered queries
- **XLSX** parser for Excel data ingestion

### Frontend
- **Vanilla HTML/CSS/JavaScript** (no frameworks)
- **Leaflet.js** for GIS mapping
- **Chart.js** for data visualization
- **Google Fonts** (Inter typeface)

### Database
- **Tables**: gp_master, ward_master, aspirations, chat_history, unit_costs
- **Indexes**: gp_district, gp_zone, gp_cni_band, aspiration_gp, aspiration_status, etc.
- **Auto-computed**: CNI scores on ingestion

### Engine Modules
1. **rules.js** - 8-rule aspiration validation engine
2. **cni.js** - CNI computation with zone adjustments
3. **budget.js** - Budget calculation from unit costs

---

## API Endpoints

### Data
- `GET /api/districts` - List districts with CNI stats
- `GET /api/gps?district=&zone=&band=&search=` - Rural GPs (paginated)
- `GET /api/gps/:gp_id` - Single GP details
- `GET /api/wards?district=&ulb=` - Urban wards
- `GET /api/wards/:ward_id` - Single ward details

### Statistics
- `GET /api/stats/summary` - Summary KPIs + breakdowns
- `GET /api/stats/sectors` - CNI sector weights
- `GET /api/stats/cni/top?n=20&band=CRITICAL` - Top GPs by CNI
- `GET /api/stats/cni/district/:district` - District CNI breakdown

### Aspirations
- `GET /api/aspirations?gp=&district=&status=` - List aspirations
- `POST /api/aspirations/upload` - CSV upload + rule engine
- `POST /api/aspirations/run-rules` - Re-run rules on all records

### AI
- `POST /api/talk-to-data` - Natural language query to Gemini

---

## Data Schema

### gp_master
```sql
gp_id, district_eng, district_hi, block_eng, block_hi, gp_eng, gp_hi,
village_count, area_ha, pop_census2011, pop_est2026,
pop_male, pop_female, total_families, bpl_families, nfsa_families,
pucca_houses, kachha_houses, sarpanch_name, sarpanch_contact,
emitra_available, emitra_distance_km, police_station_distance_km, lpg_distance_km,
data_quality_score, fhtc_pct, handpumps, tubewells,
health_center_type, anemic_pregnant, sam_children,
school_type, students_boys, students_girls,
odf_status, total_waste_kg_day, daily_electricity_hours, bus_stand_distance_km,
shg_women, lakhpati_didi, total_farmers, pm_kisan_count, irrigation_pct,
zone, cni_score, cni_band, lat, lng
```

### aspirations
```sql
id, rajdhara_ref, district, block, gp, gp_id, ward_id,
area_type, sector, dept, item, priority,
qty_2030, qty_2035, qty_2047, funded, scheme,
lat, lng, estimated_budget_2030, estimated_budget_2035, estimated_budget_2047,
total_budget, status, status_code, fast_track, created_at
```

---

## Rule Engine (8 Rules)

Applied to every aspiration on upload:

1. **R1 - Data Integrity**: District, GP, Item required; Qty > 0
2. **R2 - GIS Validation**: Coordinates within Rajasthan bounds (23-30°N, 69-79°E)
3. **R3 - Population Norm**: Qty_2030 ≤ (population/5000 + 1)
4. **R4 - Scheme Availability**: If funded=YES, scheme must be specified
5. **R5 - Priority Alignment**: If priority=0, qty_2030 must be 0
6. **R6 - Budget Ceiling**: Total budget ≤ Rs 50 Crore
7. **R7 - Duplicate Detection**: No GP+Item duplicates in same batch
8. **R8 - Fast-Track**: Health/Water/Sanitation sectors get fast-track flag

**Outputs**: ACCEPT | REVIEW | REJECT | FUNDED

---

## CNI Formula

```
CNI = Σ(sector_gap_score × sector_weight)
    + (unfunded_count / total_accepted × 10)
    + (priority1_count / total_accepted × 5)

Base Weights (by sector):
- Health: 22%, Education: 22%, Water: 13%, Sanitation: 10%
- Roads: 11%, Electricity: 7%, Agriculture: 7%, Banking: 4%
- Housing: 8%, Governance: 4%, Environment: 2%

Zone Adjustments:
- DESERT: Health +5%, Water +5%
- TRIBAL: Health +5%, Education +5%
- URBAN: Agriculture = 0%, redistribution to Housing +2%, Governance +4%, Sanitation +1%

Band Classification:
- CRITICAL: CNI ≥ 70
- MODERATE: 40 ≤ CNI < 70
- ON TRACK: CNI < 40
```

---

## Project Structure

```
manthaan-os/
├── package.json
├── .env                      (environment variables)
├── .env.example
├── server.js                 (Express app)
├── manthaan.db              (SQLite database, auto-created)
├── db/
│   ├── schema.js            (database initialization)
│   └── queries.js           (prepared statements, helpers)
├── engine/
│   ├── rules.js             (8-rule validation engine)
│   ├── cni.js               (CNI computation)
│   └── budget.js            (budget calculation)
├── routes/
│   ├── gps.js               (GET /api/gps*)
│   ├── wards.js             (GET /api/wards*)
│   ├── aspirations.js       (GET/POST /api/aspirations*)
│   ├── stats.js             (GET /api/stats*)
│   └── talk-to-data.js      (POST /api/talk-to-data)
├── scripts/
│   └── ingest.js            (Excel → SQLite data pipeline)
├── data/
│   ├── Rural_GP_Clean_v5_Complete.xlsx
│   └── Urban_Ward_Clean_v4_Complete.xlsx
└── public/
    ├── index.html           (single-page app)
    ├── style.css            (Manthaan OS design system)
    └── app.js               (frontend logic)
```

---

## Deployment

### Development
```bash
npm run dev    # With nodemon auto-reload
```

### Production
```bash
npm start
```

Set `NODE_ENV=production` and `GEMINI_API_KEY` via environment.

### Heroku/Cloud Run
```bash
git push heroku main
# Or use Cloud Run with Dockerfile
```

---

## Browser Compatibility

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile-responsive (tablets, phones)

---

## Performance

- **GIS Map**: 1000+ markers rendered efficiently
- **Pagination**: 50 GPs per page (14,403 total)
- **CNI Computation**: ~5 seconds for all GPs on first run
- **Database**: <100ms queries on 14K+ records

---

## Future Enhancements

- [ ] User authentication & role-based access
- [ ] Real-time collaboration on aspirations
- [ ] Advanced filtering & saved views
- [ ] Multi-language UI (currently Hindi/English in AI only)
- [ ] Blockchain audit trail for transparency
- [ ] Mobile app (React Native)
- [ ] Data export (PDF reports, Excel)
- [ ] Integration with Rajasthan e-governance portal

---

## Contact

**Built for RITI | Viksit Rajasthan @ 2047**
**By Aasvaa Innovation Labs, Jaipur**

Technical Bible v1.0 | May 2026
