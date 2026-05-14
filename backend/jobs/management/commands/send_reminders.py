from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from django.core.mail import send_mail
from django.conf import settings
from jobs.models import ScheduledInterview

class Command(BaseCommand):
    help = 'Sends reminder emails for upcoming interviews'

    def handle(self, *args, **kwargs):
        now = timezone.now()
        # Look for interviews starting in the next 30 minutes
        threshold = now + timedelta(minutes=30)
        
        upcoming_interviews = ScheduledInterview.objects.filter(
            status='scheduled',
            reminder_sent=False,
            scheduled_time__gt=now,
            scheduled_time__lte=threshold
        )
        
        self.stdout.write(f"Found {upcoming_interviews.count()} interviews to notify.")
        
        for interview in upcoming_interviews:
            user_email = interview.user.email
            if not user_email:
                continue
            
            subject = "Reminder: Your Mock Interview starts soon! - SprintHire"
            message = f"""
            Hi {interview.user.profile.full_name or interview.user.username},
            
            This is a reminder that your mock interview is scheduled to start in less than 30 minutes.
            
            Details:
            - Time: {interview.scheduled_time.strftime('%Y-%m-%d %H:%M:%S')} UTC
            - Role: {interview.job.title if interview.job else 'Practice Session'}
            
            Please make sure you are in a quiet environment and have a stable internet connection.
            
            Link to dashboard: {settings.CORS_ALLOWED_ORIGINS[0]}/student/dashboard
            
            Best regards,
            SprintHire Team
            """
            
            try:
                send_mail(
                    subject,
                    message,
                    settings.DEFAULT_FROM_EMAIL,
                    [user_email],
                    fail_silently=False,
                )
                interview.reminder_sent = True
                interview.save()
                self.stdout.write(self.style.SUCCESS(f"Reminder sent to {user_email}"))
            except Exception as e:
                self.stdout.write(self.style.ERROR(f"Failed to send reminder to {user_email}: {str(e)}"))
