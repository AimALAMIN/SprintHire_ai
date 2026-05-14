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
    application_link = models.URLField(max_length=500, blank=True, null=True, help_text="Link to the external application form")
    contact_name = models.CharField(max_length=255, blank=True, help_text="Hiring Manager / Recruiter Full Name")
    contact_email = models.EmailField(blank=True, help_text="Hiring Manager / Recruiter Email")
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
    coding_score = models.IntegerField(null=True, blank=True)
    transcript = models.TextField(blank=True, null=True)
    candidate_code = models.TextField(blank=True, null=True)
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

class RoomScan(models.Model):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name='room_scans', null=True, blank=True)
    job = models.ForeignKey(Job, on_delete=models.CASCADE, null=True, blank=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    video = models.FileField(upload_to='room_scans/')
    rotation_angle = models.FloatField(default=0)
    is_verified = models.BooleanField(default=False)
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"RoomScan {self.id} for {self.user.username}"

class CodingChallenge(models.Model):
    DIFFICULTY_LEVELS = [
        ('easy', 'Easy'),
        ('medium', 'Medium'),
        ('hard', 'Hard'),
    ]
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='coding_challenges', null=True, blank=True)
    title = models.CharField(max_length=200)
    description = models.TextField()
    difficulty = models.CharField(max_length=10, choices=DIFFICULTY_LEVELS, default='medium')
    examples = models.JSONField(default=list)  # [{input: "", expected_output: "", explanation: ""}]
    constraints = models.JSONField(default=list) # ["constraint 1", "constraint 2"]
    hidden_test_cases = models.JSONField(default=list) # [{input: "", expected_output: ""}]
    starter_code = models.TextField(blank=True)

    def __str__(self):
        return f"Challenge: {self.title}"

class AptitudeQuestion(models.Model):
    CATEGORY_CHOICES = [
        ('logical', 'Logical Reasoning'),
        ('quantitative', 'Quantitative Aptitude'),
        ('verbal', 'Verbal Ability'),
        ('technical', 'Technical Aptitude'),
    ]
    question_text = models.TextField()
    option_a = models.CharField(max_length=500)
    option_b = models.CharField(max_length=500)
    option_c = models.CharField(max_length=500)
    option_d = models.CharField(max_length=500)
    correct_option = models.CharField(max_length=1, choices=[('A', 'A'), ('B', 'B'), ('C', 'C'), ('D', 'D')])
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='logical')
    explanation = models.TextField(blank=True)

    def __str__(self):
        return f"[{self.category}] {self.question_text[:50]}"

class LearningRoadmap(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='roadmaps')
    title = models.CharField(max_length=255)
    target_role = models.CharField(max_length=255)
    skills_covered = models.JSONField(default=list)
    nodes = models.JSONField(default=list) # [{ id, title, description, skills, courses: [{title, link, platform}], status: "pending" | "in_progress" | "completed" }]
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} Roadmap for {self.user.username}"

class SkillProgress(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='skill_progress')
    skill_name = models.CharField(max_length=255)
    mastery_level = models.IntegerField(default=0) # 0 to 100
    learning_hours = models.IntegerField(default=0)
    last_practiced = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'skill_name')

    def __str__(self):
        return f"{self.skill_name} ({self.mastery_level}%) - {self.user.username}"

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
    reminder_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Scheduled Interview for {self.user.username} at {self.scheduled_time}"

