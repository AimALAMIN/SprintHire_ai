import os
import django
import json

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from rest_framework.test import APIRequestFactory, force_authenticate
from django.contrib.auth.models import User
from jobs.views import GenerateNextQuestionView
from jobs.models import Job

def test_dynamic_question():
    factory = APIRequestFactory()
    user = User.objects.get(username="test_student_123")
    job = Job.objects.first() # Get any job for testing
    
    view = GenerateNextQuestionView.as_view()

    # Test 1: First Question
    print("--- Test 1: Initial Greeting ---")
    data = {"job_id": job.id, "transcript": ""}
    request = factory.post('/api/jobs/generate-next-question/', data=data, format='json')
    force_authenticate(request, user=user)
    response = view(request)
    if response.status_code == 200:
        print(f"AI: {response.data['next_question']}")
    else:
        print(f"Error: {response.data}")

    # Test 2: Follow-up Question
    print("\n--- Test 2: Follow-up Question ---")
    transcript = f"[AI Recruiter]: {response.data.get('next_question', 'Intro')}\n[Candidate]: Hi, I am a software engineer with 5 years of experience in React and Node.js. I've built several scalable web apps."
    data = {"job_id": job.id, "transcript": transcript}
    request = factory.post('/api/jobs/generate-next-question/', data=data, format='json')
    force_authenticate(request, user=user)
    response = view(request)
    if response.status_code == 200:
        print(f"AI: {response.data['next_question']}")
    else:
        print(f"Error: {response.data}")

if __name__ == "__main__":
    test_dynamic_question()
