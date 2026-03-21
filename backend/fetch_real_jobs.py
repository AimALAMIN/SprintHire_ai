import os
import django
import requests
import json
import re

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import CompanyProfile, Job

def clean_html(raw_html):
    if not raw_html:
        return ""
    cleanr = re.compile('<.*?>|&([a-z0-9]+|#[0-9]{1,6}|#x[0-9a-f]{1,6});')
    cleantext = re.sub(cleanr, ' ', raw_html)
    return ' '.join(cleantext.split())

print("Fetching real jobs from Remotive API...")
try:
    headers = {'User-Agent': 'Mozilla/5.0 SprintHire/1.0'}
    response = requests.get("https://remotive.com/api/remote-jobs?category=software-dev&limit=60", headers=headers, timeout=30)
    response.raise_for_status()
    data = response.json()
    jobs = data.get('jobs', [])
    
    # Clear old dummy jobs
    Job.objects.all().delete()
    
    count = 0
    for job_data in jobs:
        company_name = job_data.get('company_name') or 'Tech Company'
        title = job_data.get('title', 'Software Engineer')
        description_html = job_data.get('description', '')
        description = clean_html(description_html)
        location = job_data.get('candidate_required_location', 'Remote')
        tags = job_data.get('tags', [])
        
        # Create or get company profile
        username = re.sub(r'[^a-zA-Z0-9]', '_', company_name.lower())[:30]
        user, _ = User.objects.get_or_create(username=username, defaults={'email': f"{username}@example.com"})
        if _:
            user.set_password('password123')
            user.save()
            
        profile, _ = CompanyProfile.objects.get_or_create(user=user, defaults={'name': company_name})
        
        # Determine skills from tags and title
        skills = tags if tags else []
        if not skills:
            if "React" in description or "React" in title: skills.append("React")
            if "Python" in description or "Python" in title: skills.append("Python")
            if "Java" in description or "Java" in title: skills.append("Java")
            if "Node" in description or "Node" in title: skills.append("Node.js")
            if "SQL" in description or "SQL" in title: skills.append("SQL")
            if "AWS" in description or "AWS" in title: skills.append("AWS")
            if "Docker" in description or "Docker" in title: skills.append("Docker")
            if "C++" in description or "C++" in title: skills.append("C++")
            if "TypeScript" in description or "TypeScript" in title: skills.append("TypeScript")
            if not skills: skills = ["Software Engineering"]
            
        Job.objects.create(
            company=profile,
            title=title[:250],
            description=description[:2500] if description else "No description provided.",
            required_skills=skills[:15],
            location=location[:100],
            is_active=True
        )
        count += 1
        if count >= 30:  # Limit to 30 to stay fast
            break
        
    print(f"Successfully fetched and seeded {count} REAL, LIVE jobs from Remotive API!")

except Exception as e:
    print("Error fetching jobs:", e)
