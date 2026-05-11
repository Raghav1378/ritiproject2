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
processed_data = []
original_df = None


def apply_rules(record: Dict[str, Any], all_records: List[Dict] = None, record_index: int = 0) -> Dict[str, Any]:
    """Apply all 8 rules strictly following the user's logic checklist"""
    
    # R1 - DATA INTEGRITY
    if not record.get('district') or not record.get('block') or not record.get('gp') or not record.get('item'):
        return {
            "status": "REJECT",
            "code": "R1-NULL",
            "reason": "Missing district, block, GP, or item"
        }

    qty_2030 = float(record.get('qty_2030', 0) or 0)
    qty_2035 = float(record.get('qty_2035', 0) or 0)
    qty_2047 = float(record.get('qty_2047', 0) or 0)

    if qty_2030 == 0 and qty_2035 == 0 and qty_2047 == 0:
        return {
            "status": "REJECT",
            "code": "R1-ZERQTY",
            "reason": "All qty columns (2030, 2030-35, 2035-47) are zero/null"
        }

    # Initialize accumulation for remaining rules
    accumulated_status = "ACCEPT"
    accumulated_codes = []

    # R2 - GIS VALIDATION
    lat = record.get('lat')
    lng = record.get('lng')

    if lat is None or lng is None or str(lat).strip() == '' or str(lng).strip() == '':
        accumulated_codes.append("R2-NOGIS")
        accumulated_status = "REVIEW"
    else:
        try:
            lat_val = float(lat)
            lng_val = float(lng)
            if lat_val < 23 or lat_val > 30 or lng_val < 69 or lng_val > 79:
                return {
                    "status": "REJECT",
                    "code": "R2-BADGIS",
                    "reason": "Coordinates outside Rajasthan bounds"
                }
        except:
            accumulated_codes.append("R2-NOGIS")
            accumulated_status = "REVIEW"

    # R3 - POPULATION NORM (PLACEHOLDER)
    # Prompt mandates: Always Status: REVIEW, Code: R3-NOBASELINE
    if accumulated_status == "ACCEPT":
        accumulated_codes.append("R3-NOBASELINE")
        accumulated_status = "REVIEW"

    # R4 - SCHEME AVAILABILITY
    funded = record.get('funded')
    scheme = str(record.get('scheme') or '').strip()

    if funded == 'YES' or str(funded).upper() == 'YES':
        if not scheme or scheme == '':
            accumulated_codes.append("R4-NOSCHEMENAME")
            if accumulated_status == "ACCEPT":
                accumulated_status = "REVIEW"
        else:
            if accumulated_status == "ACCEPT":
                accumulated_status = "FUNDED"
            accumulated_codes.append("R4-FUNDED")
    else:
        accumulated_codes.append("R4-UNFUNDED")

    # R5 - PRIORITY CONSISTENCY
    priority = float(record.get('priority', 0) or 0)
    if priority == 0 and qty_2030 > 0:
        accumulated_codes.append("R5-LOWPRIO")
        if accumulated_status == "ACCEPT":
            accumulated_status = "REVIEW"

    # R6 - BUDGET THRESHOLD
    budget = qty_2030 * 1000000  # Rs 10L per unit
    if budget > 500000000:  # Rs 50 Crore
        return {
            "status": "REJECT",
            "code": "R6-BUDGETEXCEED",
            "reason": "Budget exceeds Rs 50 Crore"
        }

    # R7 - DUPLICATE DETECTION
    if all_records:
        gp = record.get('gp')
        item = record.get('item')
        count = sum(1 for i in range(record_index) if 
                   all_records[i].get('gp') == gp and all_records[i].get('item') == item)
        if count > 0:
            return {
                "status": "REJECT",
                "code": "R7-DUPLICATE",
                "reason": "Duplicate (GP, item) pair (rejected rest)"
            }

    # R8 - CRITICAL SECTOR FAST-TRACK
    item_text = str(record.get('item', ''))
    is_critical = "जल" in item_text or "स्वास्थ्य" in item_text or "स्वच्छता" in item_text
    
    if is_critical:
        if accumulated_status == "REVIEW":
            accumulated_status = "ACCEPT"
        accumulated_codes.append("R8-CRITICAL")

    # Resolve reason
    if accumulated_status == "FUNDED":
        reason = f"Scheme: {scheme}"
    elif accumulated_status == "REVIEW":
        reason_map = {
            "R2-NOGIS": "GIS coordinates not available",
            "R3-NOBASELINE": "Baseline population data not available",
            "R4-NOSCHEMENAME": "Funded but no scheme name",
            "R5-LOWPRIO": "Low priority with 2030 target"
        }
        reason = " | ".join([reason_map.get(c, c) for c in accumulated_codes if c in reason_map])
        if not reason:
            reason = "Requires manual review"
    else:
        reason = "Record processed successfully"

    final_code = ",".join(accumulated_codes) if accumulated_codes else accumulated_status

    return {
        "status": accumulated_status,
        "code": final_code,
        "reason": reason
    }


def process_csv_data(df: pd.DataFrame) -> List[Dict[str, Any]]:
    global processed_data, original_df
    processed_data = []
    original_df = df.copy()

    records_list = df.to_dict('records')

    for idx, record in enumerate(records_list):
        cleaned_record = {}
        for key, val in record.items():
            cleaned_record[key] = None if pd.isna(val) else val

        cleaned_record['id'] = idx + 1
        rule_result = apply_rules(cleaned_record, records_list, idx)

        result_record = {
            'id': cleaned_record['id'],
            'district': cleaned_record.get('district'),
            'block': cleaned_record.get('block'),
            'gp': cleaned_record.get('gp'),
            'item': cleaned_record.get('item'),
            'priority': int(float(cleaned_record.get('priority', 0) or 0)),
            'qty_2030': float(cleaned_record.get('qty_2030', 0) or 0),
            'status': rule_result['status'],
            'code': rule_result['code'],
            'reason': rule_result['reason']
        }

        processed_data.append(result_record)

    return processed_data


@app.post("/upload")
async def upload_csv(file: UploadFile = File(...)):
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Must be CSV")

    try:
        contents = await file.read()
        df = pd.read_csv(io.StringIO(contents.decode('utf-8')))
        df.columns = [col.strip() for col in df.columns]
        
        mapping = {
            'जिला': 'district', 'ब्लॉक': 'block', 'ग्राम पंचायत': 'gp',
            'सब-इंडिकेटर्स': 'item', 'प्राथमिकता स्तर': 'priority',
            '2030': 'qty_2030', '2030-35': 'qty_2035', '2035-47': 'qty_2047',
            'वित्तीय स्वीकृति': 'funded', 'योजना का नाम': 'scheme',
            'अक्षांश मान': 'lat', 'देशांतर मान': 'lng'
        }
        df = df.rename(columns={k: v for k, v in mapping.items() if k in df.columns})
        
        process_csv_data(df)

        sts = [r['status'] for r in processed_data]
        return {
            "message": f"Processed {len(processed_data)} records",
            "total_records": len(processed_data),
            "summary": {
                "accept": sts.count('ACCEPT'),
                "review": sts.count('REVIEW'),
                "reject": sts.count('REJECT'),
                "funded": sts.count('FUNDED')
            },
            "processed": True
        }
    except Exception as e:
        raise HTTPException(500, detail=f"Upload error: {str(e)}")


@app.get("/results")
async def get_results(limit: int = 100):
    if not processed_data: raise HTTPException(404, "No data")
    sts = [r['status'] for r in processed_data]
    return {
        "records": processed_data[:limit],
        "summary": {
            "total": len(processed_data),
            "accept": sts.count('ACCEPT'),
            "review": sts.count('REVIEW'),
            "reject": sts.count('REJECT'),
            "funded": sts.count('FUNDED')
        }
    }


@app.get("/gp-summary")
async def get_gp_summary():
    if not processed_data: raise HTTPException(404, "No data")
    
    gps = {}
    for r in processed_data:
        name = r.get('gp', 'Unknown')
        if name not in gps:
            gps[name] = {'gp_name': name, 'total_aspirations': 0, 'accept_count': 0, 'review_count': 0, 'reject_count': 0, 'funded_count': 0, 'rule_reviews': {}, 'rule_rejects': {}}
        
        g = gps[name]
        g['total_aspirations'] += 1
        st = r['status']
        if st == 'ACCEPT': g['accept_count'] += 1
        elif st == 'REVIEW': g['review_count'] += 1
        elif st == 'REJECT': g['reject_count'] += 1
        elif st == 'FUNDED': g['funded_count'] += 1

        codes = r['code'].split(',')
        if st == 'REVIEW':
            for c in codes: 
                if c and c not in ['ACCEPT', 'FUNDED']: g['rule_reviews'][c] = g['rule_reviews'].get(c, 0) + 1
        elif st == 'REJECT':
            for c in codes: g['rule_rejects'][c] = g['rule_rejects'].get(c, 0) + 1
            
    return {"gp_summary": list(gps.values())}


@app.get("/cni-ranking")
async def get_cni_ranking():
    """Simpler Baseline CNI Calculation: CNI = (accept+funded)/total * 100 adjusted by priority weight"""
    if not processed_data: raise HTTPException(404, "No data")

    metrics = {}
    for r in processed_data:
        gp = r.get('gp', 'Unknown')
        if gp not in metrics:
            metrics[gp] = {'total': 0, 'passed': 0, 'priorities': []}
        
        m = metrics[gp]
        m['total'] += 1
        if r['status'] in ['ACCEPT', 'FUNDED']:
            m['passed'] += 1
        m['priorities'].append(r.get('priority', 0))

    out = []
    for gp, m in metrics.items():
        cni = (m['passed'] / m['total'] * 100) if m['total'] > 0 else 0
        avg_prio = sum(m['priorities']) / len(m['priorities']) if m['priorities'] else 1
        
        weighted_cni = cni * (1 + (2 - avg_prio) * 0.15)
        
        if weighted_cni >= 66.7:
            band = "HIGH"
            rec = "Interventions ready. High approval rate."
        elif weighted_cni >= 33.3:
            band = "MEDIUM"
            rec = "Address review backlog."
        else:
            band = "LOW"
            rec = "Critical overall failure. Total rework needed."

        out.append({
            "gp_name": gp,
            "total_aspirations": m['total'],
            "cni_score": round(cni, 2),
            "weighted_cni": round(weighted_cni, 2),
            "band": band,
            "recommendation": rec
        })
    
    out.sort(key=lambda x: x['weighted_cni'], reverse=True)
    
    summ = {
        "HIGH": sum(1 for x in out if x['band'] == 'HIGH'),
        "MEDIUM": sum(1 for x in out if x['band'] == 'MEDIUM'),
        "LOW": sum(1 for x in out if x['band'] == 'LOW')
    }
    
    return {"cni_ranking": out, "band_summary": summ}


@app.get("/export-csv")
async def export_csv():
    if not processed_data: raise HTTPException(404)
    out = StringIO()
    w = csv.DictWriter(out, fieldnames=['id', 'gp', 'item', 'priority', 'status', 'code', 'reason'])
    w.writeheader()
    for r in processed_data:
        w.writerow({k: r.get(k, '') for k in ['id', 'gp', 'item', 'priority', 'status', 'code', 'reason']})
    out.seek(0)
    return StreamingResponse(iter([out.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment;filename=results.csv"})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
