from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from accounts.models import Profile

class Command(BaseCommand):
    help = 'Seeds admin user with username admin and password admin123 in Django database'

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
        user.is_active = True
        user.save()

        # 2. Create or update Django Profile
        profile, _ = Profile.objects.get_or_create(user=user)
        profile.full_name = 'Admin'
        profile.role = 'student'
        profile.save()

        # 3. Create StudentProfile if needed
        from jobs.models import StudentProfile
        StudentProfile.objects.get_or_create(user=user)

        self.stdout.write(self.style.SUCCESS(f"✅ Successfully seeded Django user: '{username}' (password: '{password}')"))
