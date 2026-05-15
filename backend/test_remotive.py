import requests
import json

def test_remotive(query):
    print(f"Testing Remotive for: {query}")
    headers = {'User-Agent': 'Mozilla/5.0 SprintHire/1.0'}
    url = "https://remotive.com/api/remote-jobs"
    params = {"search": query, "limit": 5}
    try:
        res = requests.get(url, params=params, headers=headers, timeout=5)
        print(f"Status: {res.status_code}")
        if res.status_code == 200:
            data = res.json()
            jobs = data.get('jobs', [])
            print(f"Found {len(jobs)} jobs")
            for j in jobs:
                print(f"- {j.get('title')} at {j.get('company_name')} (Tags: {j.get('tags')})")
        else:
            print(f"Error: {res.text}")
    except Exception as e:
        print(f"Exception: {e}")

if __name__ == "__main__":
    test_remotive("Python")
    print("-" * 20)
    test_remotive("React")
