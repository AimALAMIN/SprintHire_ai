from django.urls import path
from .views import UploadResumeJDView
from .resume_builder import GenerateResumeView

urlpatterns = [
    path('upload/', UploadResumeJDView.as_view(), name='upload_resume'),
    path('generate/', GenerateResumeView.as_view(), name='generate_resume'),
]

