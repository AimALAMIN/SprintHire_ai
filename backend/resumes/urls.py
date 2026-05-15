from django.urls import path
from .views import UploadResumeJDView, SaveResumeView, ResumeDownloadView
from .resume_builder import GenerateResumeView

urlpatterns = [
    path('upload/', UploadResumeJDView.as_view(), name='upload_resume'),
    path('generate/', GenerateResumeView.as_view(), name='generate_resume'),
    path('save-to-profile/', SaveResumeView.as_view(), name='save_to_profile'),
    path('view/<int:resume_id>/', ResumeDownloadView.as_view(), name='view_resume'),
]

