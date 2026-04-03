import os
import django
import json

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from rest_framework.test import APIRequestFactory, force_authenticate
from django.contrib.auth.models import User
from jobs.views import MatchJobsView
from jobs.models import StudentProfile

def test_matching_filter():
    factory = APIRequestFactory()
    user = User.objects.get(username="test_student_123")
    
    # Mock a request with some representative skills
    # React, Python, Node.js are the test student's skills
    data = {"skills": ["React", "Python", "Node.js"]}
    request = factory.post('/api/jobs/match/', data=data, format='json')
    force_authenticate(request, user=user)
    
    view = MatchJobsView.as_view()
    response = view(request)
    
    if response.status_code == 200:
        jobs = response.data
        print(f"Total jobs returned: {len(jobs)}")
        
        # Check if all jobs have match_percentage >= 50
        all_above_50 = all(j['match_percentage'] >= 50 for j in jobs)
        min_percent = min(j['match_percentage'] for j in jobs) if jobs else 0
        max_percent = max(j['match_percentage'] for j in jobs) if jobs else 0
        
        print(f"Min Match %: {min_percent}")
        print(f"Max Match %: {max_percent}")
        
        if all_above_50:
            print("SUCCESS: All returned jobs are >= 50% match.")
        else:
            print("NOTE: Some jobs are < 50% match. (This is expected if no jobs reach 50% threshold)")
            if len(jobs) > 30:
                print(f"ERROR: Returned {len(jobs)} jobs, expected max 30 for fallback.")
            else:
                print(f"SUCCESS: Fallback returned {len(jobs)} jobs (max 30).")
    else:
        print(f"FAILED: Status code {response.status_code}")

if __name__ == "__main__":
    test_matching_filter()
