import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from jobs.models import StudentProfile
import google.generativeai as genai
import json

profile = StudentProfile.objects.first()
if not profile:
    print("No profile found")
    exit(1)

resume_text = profile.resume_text
api_key = os.getenv('GEMINI_API_KEY')
print('API Key present:', bool(api_key))
genai.configure(api_key=api_key)

prompt = f"""
Extract a comprehensive list of technical and soft skills from the following resume.
Output ONLY a JSON array of strings. Do not include markdown formatting or backticks.
Example: ["React", "Python", "Communication"]

Resume: {resume_text}
"""
try:
    model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
    response = model.generate_content(prompt)
    print('Raw response:', repr(response.text))
    
    text = response.text.strip()
    if text.startswith('```json'): text = text[7:]
    elif text.startswith('```'): text = text[3:]
    if text.endswith('```'): text = text[:-3]
    text = text.strip()
    print('Cleaned text:', repr(text))
    
    skills = json.loads(text)
    print('Parsed output:', skills)
except Exception as e:
    print('ERROR:', e)
