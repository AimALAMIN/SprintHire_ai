from django.urls import path
from .views import UploadResumeJDView

urlpatterns = [
    path('upload/', UploadResumeJDView.as_view(), name='upload_resume'),
]
