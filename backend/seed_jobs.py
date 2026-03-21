import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import CompanyProfile, Job

# Create dummy company user
user, created = User.objects.get_or_create(username='techcorp_hr', defaults={'email': 'hr@techcorp.com'})
if created:
    user.set_password('password123')
    user.save()

profile, created = CompanyProfile.objects.get_or_create(user=user, defaults={'name': 'TechCorp Inc.'})

# Create dummy jobs
jobs_data = [
    {
        "title": "Senior Frontend Engineer",
        "description": "We are looking for a React expert who knows modern web design, Next.js, Tailwind, and TypeScript to build beautiful UIs.",
        "skills": ["React", "Next.js", "TypeScript", "Tailwind", "JavaScript", "UI/UX"],
        "location": "Remote"
    },
    {
        "title": "Backend Python Developer",
        "description": "Build scalable APIs using Python, Django, DRF, and PostgreSQL. Infrastructure experience is a plus.",
        "skills": ["Python", "Django", "PostgreSQL", "REST APIs", "SQL"],
        "location": "New York, NY"
    },
    {
        "title": "Machine Learning Engineer",
        "description": "Experience with PyTorch, TensorFlow, and large language models required. Work on Gemini integration.",
        "skills": ["Python", "PyTorch", "TensorFlow", "NLP", "Machine Learning", "LLMs", "AI"],
        "location": "San Francisco, CA"
    },
    {
        "title": "Full Stack Developer",
        "description": "Handle both React frontend and Node.js backend. Mongo DB experience heavily desired.",
        "skills": ["React", "Node.js", "JavaScript", "Express", "MongoDB", "Full Stack"],
        "location": "Austin, TX"
    }
]

for jd in jobs_data:
    Job.objects.get_or_create(
        company=profile,
        title=jd['title'],
        defaults={
            'description': jd['description'],
            'required_skills': jd['skills'],
            'location': jd['location'],
            'is_active': True
        }
    )

print("Database successfully seeded with test jobs! You can now view them in the Student Portal.")
