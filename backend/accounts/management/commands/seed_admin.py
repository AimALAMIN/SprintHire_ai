import os
import requests
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from django.conf import settings
from accounts.models import Profile

class Command(BaseCommand):
    help = 'Seeds admin user with username admin and password admin123 in Django and Supabase'

    def handle(self, *args, **options):
        username = 'admin'
        email = 'admin@sprinthire.com'
        password = 'admin123'

        # 1. Create or update Django superuser
        user, created = User.objects.get_or_create(username=username, defaults={'email': email})
        user.email = email
        user.set_password(password)
        user.is_staff = True
        user.is_superuser = True
        user.save()

        # 2. Create or update Django Profile
        profile, _ = Profile.objects.get_or_create(user=user)
        profile.full_name = 'Admin'
        profile.role = 'student'
        profile.save()

        self.stdout.write(self.style.SUCCESS(f"✅ Successfully seeded Django user: '{username}' (password: '{password}')"))

        # 3. Also sync/seed with Supabase Auth
        supabase_url = getattr(settings, 'SUPABASE_URL', '')
        supabase_key = getattr(settings, 'SUPABASE_KEY', '')

        if supabase_url and supabase_key:
            try:
                # Try creating user in Supabase with auto-confirm
                admin_auth_url = f"{supabase_url.rstrip('/')}/auth/v1/admin/users"
                headers = {
                    "apikey": supabase_key,
                    "Authorization": f"Bearer {supabase_key}",
                    "Content-Type": "application/json"
                }
                body = {
                    "email": email,
                    "password": password,
                    "email_confirm": True,
                    "user_metadata": {"full_name": "Admin", "role": "student"}
                }
                res = requests.post(admin_auth_url, json=body, headers=headers, timeout=10)
                if res.status_code in [200, 201]:
                    self.stdout.write(self.style.SUCCESS(f"✅ Successfully seeded Supabase Auth user: '{email}'"))
                elif "already" in res.text.lower() or res.status_code == 422:
                    # User exists, update password
                    self.stdout.write(self.style.SUCCESS(f"ℹ️ Supabase user '{email}' already exists in auth."))
                else:
                    # Fallback to standard signup
                    signup_url = f"{supabase_url.rstrip('/')}/auth/v1/signup"
                    s_res = requests.post(signup_url, json={"email": email, "password": password}, headers={"apikey": supabase_key}, timeout=10)
                    self.stdout.write(self.style.SUCCESS(f"ℹ️ Supabase signup status: {s_res.status_code}"))
            except Exception as e:
                self.stdout.write(self.style.WARNING(f"⚠️ Supabase sync warning: {str(e)}"))
