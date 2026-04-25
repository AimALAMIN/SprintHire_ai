import os
import django
import random
import re
import sys

# Set up Django environment
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.append(BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import CompanyProfile, Job

def generate_bulk_jobs(count=1000):
    print(f"Starting to generate {count} jobs...")

    companies_data = [
        ("Google", "Innovating search and AI.", "https://google.com"),
        ("Microsoft", "Empowering the world to achieve more.", "https://microsoft.com"),
        ("Amazon", "Earth's most customer-centric company.", "https://amazon.com"),
        ("Meta", "Building the future of social connection.", "https://meta.com"),
        ("Apple", "Think Different.", "https://apple.com"),
        ("Netflix", "Entertaining the world.", "https://netflix.com"),
        ("Stripe", "Financial infrastructure for the internet.", "https://stripe.com"),
        ("OpenAI", "Ensuring AGI benefits all of humanity.", "https://openai.com"),
        ("Tesla", "Accelerating the world's transition to sustainable energy.", "https://tesla.com"),
        ("Adobe", "Changing the world through digital experiences.", "https://adobe.com"),
        ("Salesforce", "Success anywhere with the world's #1 CRM.", "https://salesforce.com"),
        ("Uber", "Igniting opportunity by setting the world in motion.", "https://uber.com"),
        ("Airbnb", "Belong anywhere.", "https://airbnb.com"),
        ("Slack", "Where work happens.", "https://slack.com"),
        ("Spotify", "Music for everyone.", "https://spotify.com"),
        ("Twitter", "What's happening.", "https://twitter.com"),
        ("Lyft", "A ride whenever you need one.", "https://lyft.com"),
        ("Pinterest", "Discover recipes, home ideas, style inspiration.", "https://pinterest.com"),
        ("Snapchat", "Open your camera.", "https://snapchat.com"),
        ("Reddit", "The front page of the internet.", "https://reddit.com"),
    ]

    titles = [
        "Software Engineer", "Senior Software Engineer", "Junior Developer", 
        "Frontend Developer", "Backend Developer", "Full Stack Developer",
        "Mobile App Developer", "iOS Developer", "Android Developer",
        "DevOps Engineer", "Site Reliability Engineer", "Cloud Solutions Architect",
        "Data Scientist", "Data Engineer", "Machine Learning Engineer",
        "AI Researcher", "Product Manager", "UI/UX Designer",
        "QA Engineer", "Security Engineer", "Embedded Systems Engineer",
        "Game Developer", "Blockchain Engineer", "System Administrator"
    ]

    locations = [
        "Remote", "San Francisco, CA", "Seattle, WA", "New York, NY", 
        "Austin, TX", "London, UK", "Berlin, DE", "Toronto, CA",
        "Singapore", "Tokyo, JP", "Bangalore, IN", "Hyderabad, IN"
    ]

    skills_pool = [
        "Python", "JavaScript", "TypeScript", "React", "Node.js", "Java", "C++", "C#", 
        "Go", "Rust", "Swift", "Kotlin", "Ruby", "PHP", "SQL", "NoSQL", "PostgreSQL", 
        "MongoDB", "Redis", "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform",
        "HTML", "CSS", "Tailwind", "Git", "Jest", "PyTorch", "TensorFlow", "GraphQL",
        "Web Development", "Backend Development", "Frontend Development", "Problem Solving"
    ]

    descriptions = [
        "We are looking for a highly motivated {title} to join our growing team. You will be responsible for building scalable and efficient systems.",
        "Join us as a {title} and help us build the future of our platform. You'll work with modern technologies and a world-class team.",
        "As a {title}, you will play a key role in designing and implementing new features. We value innovation and collaboration.",
        "Looking for a {title} with a passion for excellence. You will contribute to high-impact projects and work in a fast-paced environment.",
        "We need a {title} who can think outside the box and solve complex problems. Competitive salary and great benefits included."
    ]

    # Pre-create company profiles to speed up
    companies = []
    print(f"Initializing {len(companies_data)} companies...")
    for name, desc, web in companies_data:
        username = re.sub(r'[^a-zA-Z0-9]', '_', name.lower())[:30]
        user, created = User.objects.get_or_create(username=username, defaults={'email': f"{username}@example.com"})
        if created:
            user.set_password('password123')
            user.save()
        profile, _ = CompanyProfile.objects.get_or_create(user=user, defaults={'name': name, 'description': desc, 'website': web})
        companies.append(profile)
    print("Companies initialized.")

    # Bulk create jobs
    jobs_to_create = []
    for i in range(count):
        title = random.choice(titles)
        company = random.choice(companies)
        location = random.choice(locations)
        
        # Pick 3-6 random skills
        req_skills = random.sample(skills_pool, random.randint(3, 6))
        
        desc_template = random.choice(descriptions)
        description = desc_template.format(title=title)
        
        # Add a placeholder unique ID to the title for tracking if needed
        full_title = f"{title}"
        if i % 10 == 0: # Add some variety
            full_title = f"{random.choice(['Senior ', 'Lead ', 'Staff ', 'Associate ', ''])} {title}"

        jobs_to_create.append(Job(
            company=company,
            title=full_title[:250],
            description=description[:2500],
            required_skills=req_skills,
            location=location[:100],
            is_active=True
        ))

        # Create in batches of 100 to avoid memory issues
        if len(jobs_to_create) >= 100:
            Job.objects.bulk_create(jobs_to_create)
            jobs_to_create = []
            print(f"Created {i+1} jobs...")

    # Create remaining jobs
    if jobs_to_create:
        Job.objects.bulk_create(jobs_to_create)

    print(f"Successfully added {count} jobs to the database!")

if __name__ == "__main__":
    generate_bulk_jobs(1000)
