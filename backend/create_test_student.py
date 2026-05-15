import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import StudentProfile

def create_test_student():
    username = "test_student_123"
    email = "test_student@example.com"
    password = "password123"
    
    user, created = User.objects.get_or_create(username=username, defaults={"email": email})
    if created:
        user.set_password(password)
        user.save()
        print(f"User {username} created.")
    else:
        print(f"User {username} already exists.")
        
    profile, created = StudentProfile.objects.get_or_create(
        user=user, 
        defaults={
            "resume_text": "Experienced Software Engineer with skills in React, Python, and Node.js.",
            "resume_skills": ["React", "Python", "Node.js"]
        }
    )
    if created:
        print("Student profile created.")
    else:
        profile.resume_skills = ["React", "Python", "Node.js"]
        profile.save()
        print("Student profile updated.")

if __name__ == "__main__":
    create_test_student()
