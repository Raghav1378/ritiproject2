import pandas as pd
import json

try:
    df = pd.read_csv("c:/Users/91800/Desktop/riti_project_2/sample_data.csv")
    items = df['सब-इंडिकेटर्स'].dropna().unique().tolist()
    with open("items_list.json", "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)
    print("Items list saved.")
except Exception as e:
    print("Error:", e)
