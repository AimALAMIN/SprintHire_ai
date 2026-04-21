import os
import django
import sys

# Add the project directory to sys.path
sys.path.append('d:\\all files\\Documents\\MY PROJECTS\\SprintHire_ai\\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import ScheduledInterview
from django.utils import timezone

try:
    user = User.objects.first()
    if not user:
        print("No user found")
    else:
        print(f"Testing with user: {user.username}")
        # Try to create a scheduled interview
        interview = ScheduledInterview.objects.create(
            user=user,
            scheduled_time=timezone.now(),
            custom_jd="Test JD"
        )
        print(f"Successfully created interview with ID: {interview.id}")
        interview.delete()
        print("Test passed")
except Exception as e:
    print(f"Error: {e}")
    import traceback
    traceback.print_exc()
