from django.db import models
from django.contrib.auth.models import User

class CompanyProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='company_profile')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    website = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

class Job(models.Model):
    company = models.ForeignKey(CompanyProfile, on_delete=models.CASCADE, related_name='jobs')
    title = models.CharField(max_length=255)
    description = models.TextField()
    required_skills = models.JSONField(default=list, help_text="List of required skills")
    location = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} at {self.company.name}"

class Application(models.Model):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='applications')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='applications')
    resume_skills = models.JSONField(default=list, blank=True)
    resume_match_score = models.IntegerField(null=True, blank=True)
    interview_score = models.IntegerField(null=True, blank=True)
    interview_feedback = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=50, default='Applied')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('job', 'user')

    def __str__(self):
        return f"{self.user.username} - {self.job.title}"

class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='student_profile')
    resume_text = models.TextField(blank=True)
    resume_json = models.JSONField(default=dict, blank=True, help_text="Stored version of the resume builder data")
    resume_skills = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"StudentProfile for {self.user.username}"

class Resume(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='resumes')
    name = models.CharField(max_length=255)
    content_text = models.TextField(blank=True)
    content_json = models.JSONField(default=dict, blank=True)
    file = models.FileField(upload_to='resumes/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.user.username})"

class ProctoringViolation(models.Model):
    VIOLATION_TYPES = [
        ('no_face', 'No Face Detected'),
        ('multiple_faces', 'Multiple Faces Detected'),
        ('face_mismatch', 'Identity Mismatch'),
        ('tab_switch', 'Tab Switching'),
    ]
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name='violations', null=True, blank=True)
    scheduled_interview = models.ForeignKey('ScheduledInterview', on_delete=models.CASCADE, related_name='violations', null=True, blank=True)
    violation_type = models.CharField(max_length=50, choices=VIOLATION_TYPES)
    timestamp = models.DateTimeField(auto_now_add=True)
    details = models.TextField(blank=True)

    def __str__(self):
        user = self.application.user.username if self.application else "Practice Session"
        return f"Violation {self.violation_type} by {user}"

class ScheduledInterview(models.Model):
    STATUS_CHOICES = (
        ('scheduled', 'Scheduled'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='scheduled_interviews')
    job = models.ForeignKey(Job, on_delete=models.CASCADE, null=True, blank=True, help_text="Linked job if applicable")
    custom_jd = models.TextField(blank=True, help_text="Custom job description if generated from analyzer")
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True)
    scheduled_time = models.DateTimeField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='scheduled')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Scheduled Interview for {self.user.username} at {self.scheduled_time}"
