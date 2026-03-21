import random
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from jobs.models import CompanyProfile, Job

class Command(BaseCommand):
    help = 'Seeds the database with realistic test companies and jobs'

    def handle(self, *args, **kwargs):
        self.stdout.write("Starting database seed...")

        # Clear existing data? Or just append. We'll just append if missing.
        user_data = [
            ("google_hr", "Google", "Innovating search and AI.", "https://google.com"),
            ("microsoft_hr", "Microsoft", "Empowering the world to achieve more.", "https://microsoft.com"),
            ("stripe_hr", "Stripe", "Financial infrastructure for the internet.", "https://stripe.com"),
            ("netflix_hr", "Netflix", "Entertaining the world.", "https://netflix.com"),
            ("openai_hr", "OpenAI", "Ensuring AGI benefits all of humanity.", "https://openai.com")
        ]

        jobs_data = [
            {
                "company_idx": 0,
                "title": "Senior Frontend Engineer",
                "location": "Mountain View, CA",
                "skills": ["React", "TypeScript", "Next.js", "Redux"],
                "desc": "Join our Core Web team to build the next generation of Search UI using modern React."
            },
            {
                "company_idx": 0,
                "title": "Machine Learning Researcher",
                "location": "Remote",
                "skills": ["Python", "PyTorch", "TensorFlow", "Deep Learning"],
                "desc": "Research and develop large language models to assist everyday query understanding."
            },
            {
                "company_idx": 1,
                "title": "Cloud Solutions Architect",
                "location": "Seattle, WA",
                "skills": ["Azure", "Kubernetes", "Docker", "Go", "C#"],
                "desc": "Help enterprise customers migrate successfully to Microsoft Azure infrastructure."
            },
            {
                "company_idx": 2,
                "title": "Backend Payment Engineer",
                "location": "San Francisco, CA",
                "skills": ["Ruby", "Go", "PostgreSQL", "Kafka"],
                "desc": "Build highly scalable, reliable payment processing infrastructure handling millions of concurrent requests."
            },
            {
                "company_idx": 3,
                "title": "Full Stack Streaming Engineer",
                "location": "Los Gatos, CA",
                "skills": ["Node.js", "React", "Java", "GraphQL"],
                "desc": "Enhance our content delivery UI and microservices that power global streaming experiences."
            },
            {
                "company_idx": 4,
                "title": "AI Safety Engineer",
                "location": "San Francisco, CA",
                "skills": ["Python", "Rust", "LLMs", "Reinforcement Learning"],
                "desc": "Work on adversarial testing and alignment for our upcoming foundational models."
            }
        ]

        companies = []

        for username, c_name, c_desc, c_web in user_data:
            user, _ = User.objects.get_or_create(username=username, defaults={"email": f"hr@{c_name.lower()}.com"})
            company, created = CompanyProfile.objects.get_or_create(
                user=user,
                defaults={
                    "name": c_name,
                    "description": c_desc,
                    "website": c_web
                }
            )
            companies.append(company)
            if created:
                self.stdout.write(self.style.SUCCESS(f"Created company: {c_name}"))

        for job in jobs_data:
            company = companies[job["company_idx"]]
            j, created = Job.objects.get_or_create(
                company=company,
                title=job["title"],
                defaults={
                    "description": job["desc"],
                    "location": job["location"],
                    "required_skills": job["skills"],
                    "is_active": True
                }
            )
            if created:
                self.stdout.write(self.style.SUCCESS(f"Created job: {job['title']} at {company.name}"))

        self.stdout.write(self.style.SUCCESS("Database seeded successfully!"))

