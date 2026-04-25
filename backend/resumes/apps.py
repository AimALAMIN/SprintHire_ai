from django.apps import AppConfig
import os

class ResumesConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'resumes'
    path = os.path.dirname(os.path.abspath(__file__))
