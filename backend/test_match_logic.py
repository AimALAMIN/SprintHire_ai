import os
import django
import json

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import Job, CompanyProfile
from rest_framework.test import APIRequestFactory, force_authenticate
from jobs.views import MatchJobsView

def test_match():
    user = User.objects.first()
    if not user:
        print("No user found")
        return

    # Mock skills
    skills = ["Python", "Django", "React"]
    
    # Try to get student profile and update skills
    try:
        profile = user.student_profile
        profile.resume_skills = skills
        profile.save()
        print(f"Updated skills for {user.username}: {skills}")
    except Exception as e:
        print(f"Error updating profile: {e}")
        return

    factory = APIRequestFactory()
    view = MatchJobsView.as_view()
    
    request = factory.post('/api/jobs/match/', data={}, format='json')
    force_authenticate(request, user=user)
    
    print("Executing MatchJobsView...")
    response = view(request)
    print(f"Response Status: {response.status_code}")
    if response.status_code == 200:
        data = response.data
        print(f"Received {len(data)} jobs.")
        for j in data[:3]:
            print(f"- {j.get('title')} ({j.get('match_percentage')}% match)")
    else:
        print(f"Error: {response.data}")

if __name__ == "__main__":
    test_match()
