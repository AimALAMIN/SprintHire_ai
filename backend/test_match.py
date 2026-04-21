import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from jobs.models import StudentProfile, Job
import google.generativeai as genai
import json

profile = StudentProfile.objects.first()
if not profile:
    print('No profile found')
    exit(1)

text = profile.resume_text
print('Resume length:', len(text))

api_key = os.getenv('GEMINI_API_KEY')
genai.configure(api_key=api_key)

if profile.resume_skills:
    skills = profile.resume_skills
    print('Using cached skills:', skills)
else:
    print('Extracting skills...')
    prompt = f'''
    Extract a comprehensive list of technical and soft skills from the following resume.
    Output ONLY a JSON array of strings. Do not include markdown formatting or backticks.
    Example: ["React", "Python", "Communication"]
    
    Resume: {text}
    '''
    try:
        model = genai.GenerativeModel('gemini-3.1-flash-lite-preview')
        response = model.generate_content(prompt)
        resp_text = response.text.strip()
        if resp_text.startswith('```json'): resp_text = resp_text[7:]
        elif resp_text.startswith('```'): resp_text = resp_text[3:]
        if resp_text.endswith('```'): resp_text = resp_text[:-3]
        resp_text = resp_text.strip()
        skills = json.loads(resp_text)
        profile.resume_skills = skills
        profile.save()
        print('Extracted & Cached skills:', skills)
    except Exception as e:
        print('Error extracting skills:', e)
        exit(1)
        
matched_jobs = []
user_skills_set = set(str(s).lower() for s in skills)
for job in Job.objects.filter(is_active=True):
    req_skills = job.required_skills
    if not req_skills: continue
    req_skills_set = set(str(s).lower() for s in req_skills)
    intersection = user_skills_set.intersection(req_skills_set)
    if len(req_skills_set) > 0:
        match_percentage = int((len(intersection) / len(req_skills_set)) * 100)
    else:
        match_percentage = 0
    if match_percentage > 0:
        matched_jobs.append((match_percentage, job.title, job.company.name))

matched_jobs.sort(key=lambda x: x[0], reverse=True)
print('\n--- TOP 3 MATCHED JOBS FROM DATABASE ---')
for m in matched_jobs[:3]:
    print(f'{m[0]}% MATCH -> {m[1]} at {m[2]}')
print('----------------------------------------')
