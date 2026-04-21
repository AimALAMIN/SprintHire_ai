import os
import django
import traceback

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User
from jobs.models import ScheduledInterview
from jobs.serializers import ScheduledInterviewSerializer

# Get the first user
user = User.objects.first()

if not user:
    print("No user found")
    exit()

data = {
    "custom_jd": "Test JD",
    "resume": None,
    "scheduled_time": "2026-04-19T10:00:00.000Z"
}

serializer = ScheduledInterviewSerializer(data=data)
try:
    if serializer.is_valid(raise_exception=True):
        obj = serializer.save(user=user)
        print("Success! ID:", obj.id)
        
        # Test serialization of the created object to see if that fails
        out_serializer = ScheduledInterviewSerializer(obj)
        print("Serialized:", out_serializer.data)
except Exception as e:
    print("Error during validation/save/serialize:")
    traceback.print_exc()

