import os
import django
import sys

# Add the project directory to sys.path
sys.path.append('d:\\all files\\Documents\\MY PROJECTS\\SprintHire_ai\\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User

username = 'admin'
email = 'admin@example.com'
password = 'admin'

try:
    user = User.objects.filter(username=username).first()
    if user:
        user.set_password(password)
        user.is_superuser = True
        user.is_staff = True
        user.save()
        print(f"Password for user '{username}' has been reset to '{password}'.")
    else:
        User.objects.create_superuser(username, email, password)
        print(f"Superuser '{username}' created with password '{password}'.")
except Exception as e:
    print(f"Error: {e}")
