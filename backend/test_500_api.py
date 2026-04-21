import jwt
import requests
import json
from datetime import datetime, timezone, timedelta

payload = {
    "sub": "test-uuid-123",
    "email": "test@example.com",
    "role": "authenticated",
    "exp": int((datetime.now(timezone.utc) + timedelta(hours=1)).timestamp())
}
secret = "850a7cf0-e19c-40bf-aa83-8d51dbcc3006"
token = jwt.encode(payload, secret, algorithm="HS256")

url = "http://127.0.0.1:8000/api/jobs/scheduled/"
headers = {
    "Authorization": f"Bearer {token}",
    "Content-Type": "application/json"
}
data = {
    "custom_jd": "Test JD",
    "resume": None,
    "scheduled_time": "2026-04-19T10:00:00.000Z"
}

try:
    response = requests.post(url, headers=headers, json=data)
    print("Status Code:", response.status_code)
    if response.status_code != 201:
        print("Response Text:", response.text[:1000]) # Print first 1000 chars of HTML
except Exception as e:
    print("Exception:", e)
