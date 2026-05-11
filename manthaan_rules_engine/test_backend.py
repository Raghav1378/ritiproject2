import requests

url = 'http://localhost:8000/upload'
files = {'file': open('c:/Users/91800/Desktop/riti_project_2/sample_data.csv', 'rb')}
try:
    response = requests.post(url, files=files)
    print("Status:", response.status_code)
    print("Response:", response.json())
except Exception as e:
    print("Error:", e)
