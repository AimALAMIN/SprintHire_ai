import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import CompanyProfile, Job

def seed_indian_jobs():
    # Create an Indian HR user
    hr_user, _ = User.objects.get_or_create(username='india_hr')
    
    companies = [
        {"name": "TechFlow India", "website": "https://techflow.in"},
        {"name": "Bengaluru DevHub", "website": "https://devhub.in"},
        {"name": "Mumbai FinTech", "website": "https://mumbaifintech.in"}
    ]
    
    for i, c_data in enumerate(companies):
        # Create a unique HR user for each company
        hr_user, _ = User.objects.get_or_create(username=f"hr_{c_data['name'].lower().replace(' ', '_')}")
        
        company, _ = CompanyProfile.objects.get_or_create(
            name=c_data["name"],
            defaults={"user": hr_user, "website": c_data["website"]}
        )
        
        # Add some jobs
        jobs = [
            {
                "title": f"Full Stack Developer at {company.name}",
                "description": "Looking for a React and Django expert in Bengaluru.",
                "location": "Bengaluru, India",
                "required_skills": ["React", "Django", "PostgreSQL"]
            },
            {
                "title": f"Frontend Engineer at {company.name}",
                "description": "Next.js and Tailwind expert needed for remote role.",
                "location": "Remote, India",
                "required_skills": ["Next.js", "TailwindCSS", "TypeScript"]
            },
            {
                "title": f"Backend Architect at {company.name}",
                "description": "Senior role for scalable systems.",
                "location": "Pune, India",
                "required_skills": ["Python", "AWS", "Microservices"]
            }
        ]
        
        for j_data in jobs:
            Job.objects.get_or_create(
                company=company,
                title=j_data["title"],
                defaults=j_data
            )
            
    print("Seeded 9 Indian jobs.")

if __name__ == "__main__":
    seed_indian_jobs()
