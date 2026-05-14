from rest_framework import serializers
from .models import CompanyProfile, Job, Application
from django.contrib.auth.models import User

class CompanyProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyProfile
        fields = ['id', 'user', 'name', 'description', 'website', 'created_at']
        read_only_fields = ['user', 'created_at']

class JobSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source='company.name', read_only=True)

    class Meta:
        model = Job
        fields = ['id', 'company', 'company_name', 'title', 'description', 'required_skills', 'location', 'application_link', 'contact_name', 'contact_email', 'is_active', 'created_at', 'updated_at']
        read_only_fields = ['company', 'created_at', 'updated_at']

class ApplicationSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='user.username', read_only=True)
    job_title = serializers.CharField(source='job.title', read_only=True)

    class Meta:
        model = Application
        fields = ['id', 'job', 'job_title', 'user', 'student_name', 'resume_skills', 'resume_match_score', 'interview_score', 'interview_feedback', 'coding_score', 'transcript', 'candidate_code', 'status', 'created_at']
        read_only_fields = ['user', 'created_at']

from .models import Resume

class ResumeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resume
        fields = ['id', 'name', 'content_text', 'content_json', 'created_at']
        read_only_fields = ['created_at']

from .models import ScheduledInterview

class ScheduledInterviewSerializer(serializers.ModelSerializer):
    job_title = serializers.SerializerMethodField()
    company_name = serializers.SerializerMethodField()

    class Meta:
        model = ScheduledInterview
        fields = ['id', 'user', 'job', 'job_title', 'company_name', 'custom_jd', 'resume', 'scheduled_time', 'status', 'created_at']
        read_only_fields = ['user', 'created_at']

    def get_job_title(self, obj):
        return obj.job.title if obj.job else "Practice Interview"

    def get_company_name(self, obj):
        return obj.job.company.name if obj.job and obj.job.company else "SprintHire AI"

