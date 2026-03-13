import os
import sys
import django

# Add current directory to path
sys.path.append(os.getcwd())

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.contrib.auth.models import User

username = 'admin'
email = 'admin@example.com'
password = 'adminpassword123'

user, created = User.objects.get_or_create(username=username, defaults={'email': email})
if created:
    user.set_password(password)
    user.is_superuser = True
    user.is_staff = True
    user.save()
    print(f"Superuser '{username}' created successfully.")
else:
    user.set_password(password)
    user.is_superuser = True
    user.is_staff = True
    user.save()
    print(f"Superuser '{username}' updated successfully.")

# Verify
verified_user = User.objects.get(username=username)
print(f"Verification - Username: {verified_user.username}")
print(f"Verification - Is Staff: {verified_user.is_staff}")
print(f"Verification - Is Superuser: {verified_user.is_superuser}")
