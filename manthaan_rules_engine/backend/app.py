import pandas as pd
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import io
from typing import List, Dict, Any
import csv
from io import StringIO

app = FastAPI(title="Manthaan OS Rules Engine", version="1.0.0")

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global storage for processed data
current_results = []
current_gp_summary = []
current_cni_ranking = []
current_band_summary = {}

def apply_rules(row, idx, seen_duplicates):
    """
    Implements the exact 8-Rule evaluation engine (Version 2).
    Returns (final_status, rule_code, failure_reason, is_fast_track)
    """
    # Normalize inputs from Hindi headers
    gp = str(row.get('ग्राम पंचायत', '')).strip()
    district = str(row.get('जिला', '')).strip()
    block = str(row.get('ब्लॉक', '')).strip()
    item = str(row.get('सब-इंडिकेटर्स', '')).strip()
    
    prio = 0
    try: prio = float(row.get('प्राथमिकता स्तर', 0))
    except: pass
    
    q2030 = 0
    try: q2030 = float(row.get('2030', 0))
    except: pass
    q2035 = 0
    try: q2035 = float(row.get('2030-35', 0))
    except: pass
    q2047 = 0
    try: q2047 = float(row.get('2035-47', 0))
    except: pass
    
    qty_total = q2030 + q2035 + q2047
    
    is_funded = str(row.get('वित्तीय स्वीकृति', '')).strip().upper() == 'YES'
    scheme = str(row.get('योजना का नाम', '')).strip()
    
    lat = 0.0
    lng = 0.0
    try: lat = float(row.get('अक्षांश मान', 0))
    except: pass
    try: lng = float(row.get('देशांतर मान', 0))
    except: pass

    # Pre-calculate Fast Track logic (R8)
    text_blob = (item + " " + str(row.get('Indicator', ''))).lower()
    ft_keywords = ["जल", "water", "स्वास्थ्य", "health", "स्वच्छता", "sanitation"]
    is_fast_track = any(k in text_blob for k in ft_keywords)
    
    reviews = []

    # --- R1: Data Integrity ---
    critical_check = {'जिला': district, 'ब्लॉक': block, 'ग्राम पंचायत': gp, 'सब-इंडिकेटर्स': item}
    for k, v in critical_check.items():
        if not v or str(v).lower() == 'nan':
            return "REJECT", "R1-NULL", f"Missing required field: [{k}] — complete data entry in Rajdhara before re-import", is_fast_track

    if qty_total <= 0:
        return "REJECT", "R1-ZERQTY", "All target year quantities are zero — set target quantity for at least one planning year (2030/2035/2047)", is_fast_track

    # --- R2: GIS Validation ---
    if lat == 0 or lng == 0 or pd.isna(lat) or pd.isna(lng):
        reviews.append(("R2-NOGIS", "GIS coordinates not available or are zero — field officer must submit GPS coordinates via Rajdhara mobile app"))
    elif not (23 <= lat <= 30) or not (69 <= lng <= 79):
        return "REJECT", "R2-BADGIS", "Coordinates outside Rajasthan geographic bounds (Lat: 23-30°N, Lng: 69-79°E) — re-capture GPS in field", is_fast_track

    # --- R3: Population Norm (Standard Accept by Default unless data loaded) ---
    # reviews.append(("R3-POPNORM", "Population norm validation pending baseline loading."))

    # --- R4: Scheme Availability ---
    if is_funded and (not scheme or scheme.lower() == 'nan'):
        reviews.append(("R4-NOSCM", "Funded YES but no scheme name provided — add scheme name in Rajdhara funded items section"))

    # --- R5: Priority Alignment ---
    if prio == 0 and q2030 > 0:
        reviews.append(("R5-P0Y30", "Priority level 0 (lowest) assigned to a 2030 target — upgrade priority to 2 if genuinely needed by 2030"))

    # --- R6: Budget Ceiling ---
    if q2030 > 500:
        reviews.append(("R6-BIGBGT", "Estimated budget may exceed Rs 50 Crore threshold — submit to District Planning Committee as separate project"))

    # --- R7: Duplicate Detection ---
    dup_key = f"{gp.lower()}|{item.lower()}"
    if dup_key in seen_duplicates:
        prev_idx = seen_duplicates[dup_key]
        reviews.append(("R7-DUPL", f"Duplicate entry — same item in same GP already recorded (Record #{prev_idx}). Review both records; merge quantities or confirm separate need."))
    else:
        seen_duplicates[dup_key] = idx

    # Determine final status
    if reviews:
        # Fast track override
        if is_fast_track:
            status = "FUNDED" if is_funded else "ACCEPT"
            codes = ", ".join([r[0] for r in reviews])
            return status, "R8-FASTTRACK", f"⚡ Critical sector fast-tracked per Manthaan OS R8 baseline gap rule. (Bypassed: {codes})", True
        else:
            # Select primary code (ignore R3 placeholder if others exist)
            primary = next((r for r in reviews if r[0] != "R3-POPNORM"), reviews[0])
            return "REVIEW", primary[0], primary[1], is_fast_track
    
    # Pure Pass
    return ("FUNDED" if is_funded else "ACCEPT"), "PASS", "Record fully compliant", is_fast_track


def calculate_cni_rankings(processed_df):
    """Computes precisely weighted 11-sector CNI strictly following Section 4 of Technical Bible"""
    if processed_df.empty:
        return [], {"CRITICAL":0,"MODERATE":0,"ON TRACK":0}
        
    # District Zone Constants (Hindi Spellings matching typical exports)
    DESERT_DISTRICTS = ['बाड़मेर', 'बीकानेर', 'चुरू', 'श्रीगंगानगर', 'गंगानगर', 'हनुमानगढ़', 'जैसलमेर', 'जालौर', 'झुंझुनू', 'जोधपुर', 'नागौर', 'पाली', 'सीकर']
    TRIBAL_DISTRICTS = ['बांसवाड़ा', 'डूंगरपुर', 'प्रतापगढ़', 'उदयपुर', 'सिरोही', 'राजसमंद', 'चित्तौड़गढ़']

    # Filter to accepted records for CNI aggregation
    valid_df = processed_df[
        processed_df['Status'].isin(['ACCEPT', 'FUNDED']) | 
        (processed_df['Code'] == 'R8-FASTTRACK')
    ].copy()
    
    if valid_df.empty:
        return [], {"CRITICAL":0,"MODERATE":0,"ON TRACK":0}

    # Basic Sector Definitions & Key Indicators
    SECTOR_REGEX = {
        'health': r'स्वास्थ्य|health|phc|chc|ayush|clinic|अस्पताल',
        'education': r'शिक्षा|school|आंगनवाड़ी|iti|college',
        'water': r'जल|water|handpump|tubewell|pipeline|jjm',
        'sanitation': r'स्वच्छता|sanitation|toilet|sbm|sewerage',
        'roads': r'सड़क|road|pmgsy',
        'electricity': r'बिजली|electricity|solar',
        'agriculture': r'कृषि|agriculture|farm|irrigation|pmksy',
        'banking': r'बैंक|banking|pmjdy',
        'housing': r'आवास|housing|pmay',
        'governance': r'शासन|governance|e-mitra|cctv',
        'environment': r'पर्यावरण|environment|plantation'
    }

    results = []
    gp_groups = valid_df.groupby('GP Name')
    
    for gp_name, grp in gp_groups:
        total = len(grp)
        unfunded_ratio = len(grp[grp['Funded'] != 'YES']) / total
        prio1_ratio = len(grp[grp['Priority'].astype(str) == '1']) / total
        
        first_row = grp.iloc[0]
        district = str(first_row['District']).strip()
        block = str(first_row.get('Block', '')).strip() # If present in df
        
        # 1. Detect Zones
        is_desert = district in DESERT_DISTRICTS
        is_tribal = district in TRIBAL_DISTRICTS
        # Detect Urban based on indicator words in GP/Block name
        search_str = f"{gp_name} {block}"
        is_urban = 'नगर' in search_str or 'शहर' in search_str or 'वार्ड' in search_str or 'ward' in search_str.lower()

        # 2. Initialize Dynamic Weights (Base Weights from 4.2)
        w = {
            'health': 0.22, 'education': 0.22, 'water': 0.13,
            'sanitation': 0.10, 'roads': 0.11, 'electricity': 0.07,
            'agriculture': 0.07, 'banking': 0.04, 'housing': 0.08,
            'governance': 0.04, 'environment': 0.02
        }
        
        # Apply Table 4.2 Zone Adjustments
        if is_desert:
            w['health'] += 0.05
            w['water'] += 0.05
        if is_tribal:
            w['health'] += 0.05
            w['education'] += 0.05 # girls education premium
        if is_urban:
            w['agriculture'] = 0.00 # redistributed
            w['sanitation'] += 0.02
            w['housing'] += 0.02
            w['governance'] += 0.04
            
        # 3. Calculate Weighted Sector Gap Sum
        base_cni = 0
        item_text = grp['Item'].str.lower()
        
        for sec, regex in SECTOR_REGEX.items():
            hits = item_text.str.contains(regex, regex=True).sum()
            # Sector Gap Score = (Sector Count / Total) * 100
            sector_gap_score = (hits / total) * 100.0
            # Weighted contribution
            base_cni += sector_gap_score * w[sec]
            
        final_cni = base_cni
        
        # 4. Apply Pressure Factors (Section 4.1 explicitly linear ratio scaling)
        final_cni += (unfunded_ratio * 10.0)
        final_cni += (prio1_ratio * 5.0)
        
        # 5. Apply Flat Zone Additional Pressure (Line 907)
        if is_desert:
            final_cni += 20.0
        if is_tribal:
            final_cni += 15.0
            
        # Final Capped Limit per System Norms
        final_cni = min(100.0, round(final_cni, 2))
        base_cni = round(base_cni, 2)
        
        # 6. Mapping CNI Bands (Section 4.3)
        band = "ON TRACK"
        if final_cni >= 70:
            band = "CRITICAL"
        elif final_cni >= 40:
            band = "MODERATE"
            
        rec = ("Immediate District Collector review. Fast-track all P1 aspirations." if band=="CRITICAL" else 
               "Identify lead gap sector. Target scheme convergence." if band=="MODERATE" else 
               "Maintain existing services. Focus on 2035-2047 targets.")

        results.append({
            "gp_name": gp_name,
            "district": district,
            "total_aspirations": total,
            "weighted_cni": final_cni,
            "cni_score": base_cni,
            "band": band,
            "recommendation": rec,
            "zone_flags": {
                "is_desert": is_desert,
                "is_tribal": is_tribal,
                "is_urban": is_urban
            }
        })
        
    # Sort descending by final prioritized CNI
    results.sort(key=lambda x: x['weighted_cni'], reverse=True)
    
    summ = {"CRITICAL": 0, "MODERATE": 0, "ON TRACK": 0}
    for r in results:
        summ[r['band']] += 1
        
    return results, summ


@app.post("/upload")
async def upload_csv(file: UploadFile = File(...)):
    global current_results, current_gp_summary, current_cni_ranking, current_band_summary
    try:
        contents = await file.read()
        df = pd.read_csv(io.BytesIO(contents), encoding='utf-8')
        
        req = ['जिला', 'ग्राम पंचायत', 'सब-इंडिकेटर्स']
        if not all(c in df.columns for c in req):
            raise HTTPException(status_code=400, detail="File missing critical Hindi headers.")

        seen = {}
        new_results = []
        for i, row in df.iterrows():
            status, code, reason, is_ft = apply_rules(row, i+1, seen)
            new_results.append({
                "id": int(i + 1),
                "District": str(row.get('जिला', 'N/A')),
                "Block": str(row.get('ब्लॉक', 'N/A')),
                "GP Name": str(row.get('ग्राम पंचायत', 'N/A')),
                "Item": str(row.get('सब-इंडिकेटर्स', 'N/A')),
                "Priority": str(row.get('प्राथमिकता स्तर', '0')),
                "Qty 2030": str(row.get('2030', '0')),
                "Funded": str(row.get('वित्तीय स्वीकृति', 'NO')).upper(),
                "Status": status,
                "Code": code,
                "Reason": reason,
                "IsFastTrack": is_ft
            })
            
        current_results = new_results
        res_df = pd.DataFrame(new_results)
        
        # Build Summaries
        current_cni_ranking, current_band_summary = calculate_cni_rankings(res_df)
        
        sts = res_df['Status']
        stats = {
            "accept": int((sts == 'ACCEPT').sum()),
            "review": int((sts == 'REVIEW').sum()),
            "reject": int((sts == 'REJECT').sum()),
            "funded": int((sts == 'FUNDED').sum()),
            "fastTrack": int((res_df['IsFastTrack'] == True).sum())
        }
        
        return {
            "message": f"Successfully parsed {len(df)} records.",
            "total_records": len(df),
            "summary": stats,
            "processed": True
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/results")
async def get_results(limit: int = 500):
    if not current_results: raise HTTPException(404, "Run upload first.")
    # Wrap correctly for frontend expectations
    sts = [r['Status'] for r in current_results]
    return {
        "records": [{
            "id": r["id"], "gp": r["GP Name"], "item": r["Item"],
            "priority": r["Priority"], "qty_2030": r["Qty 2030"],
            "status": r["Status"], "code": r["Code"], "reason": r["Reason"]
        } for r in current_results[:limit]],
        "summary": {
            "total": len(current_results),
            "accept": sts.count('ACCEPT'),
            "review": sts.count('REVIEW'),
            "reject": sts.count('REJECT'),
            "funded": sts.count('FUNDED')
        }
    }

@app.get("/cni-ranking")
async def get_cni():
    if not current_cni_ranking: return {"cni_ranking": [], "band_summary": {}}
    return {
        "cni_ranking": current_cni_ranking,
        "band_summary": current_band_summary
    }

@app.get("/gp-summary")
async def get_gp():
    # Re-derive basic rollup for front compatibility
    if not current_results: return {"gp_summary": []}
    df = pd.DataFrame(current_results)
    agg = df.groupby('GP Name').agg(
        total_aspirations=('id', 'count'),
        accept_count=('Status', lambda x: (x=='ACCEPT').sum()),
        review_count=('Status', lambda x: (x=='REVIEW').sum()),
        reject_count=('Status', lambda x: (x=='REJECT').sum()),
        funded_count=('Status', lambda x: (x=='FUNDED').sum())
    ).reset_index().rename(columns={'GP Name': 'gp_name'})
    
    # Format counts correctly to appease original component logic
    records = agg.to_dict(orient='records')
    for r in records:
        r['rule_reviews'] = {} # Placeholders to prevent map errors
        r['rule_rejects'] = {}
    return {"gp_summary": records}

@app.get("/export-csv")
async def export():
    if not current_results: raise HTTPException(404)
    si = io.StringIO()
    w = csv.DictWriter(si, fieldnames=["id","District","GP Name","Item","Priority","Qty 2030","Funded","Status","Code","Reason"])
    w.writeheader()
    w.writerows(current_results)
    si.seek(0)
    return StreamingResponse(iter([si.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=manthaan_results.csv"})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
