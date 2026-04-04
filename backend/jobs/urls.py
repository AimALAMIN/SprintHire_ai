from django.urls import path
from .views import (
    CompanyProfileView,
    CompanyJobListView,
    CompanyJobDetailView,
    CompanyJobApplicantsView,
    PublicJobListView,
    ExtractSkillsView,
    MatchJobsView,
    GenerateNextQuestionView,
    AIInterviewEvaluationView,
    ApplyJobView,
    LogProctoringViolationView
)

urlpatterns = [
    # Company Portal AI Endpoints
    path('company/profile/', CompanyProfileView.as_view(), name='company-profile'),
    path('company/jobs/', CompanyJobListView.as_view(), name='company-jobs'),
    path('company/jobs/<int:pk>/', CompanyJobDetailView.as_view(), name='company-job-detail'),
    path('company/jobs/<int:pk>/applicants/', CompanyJobApplicantsView.as_view(), name='company-job-applicants'),
    
    # Student Application AI Endpoints
    path('jobs/public/', PublicJobListView.as_view(), name='public-jobs'),
    path('jobs/extract-skills/', ExtractSkillsView.as_view(), name='extract-skills'),
    path('jobs/match/', MatchJobsView.as_view(), name='match-jobs'),
    path('jobs/generate-next-question/', GenerateNextQuestionView.as_view(), name='generate-next-question'),
    path('jobs/evaluate-interview/', AIInterviewEvaluationView.as_view(), name='evaluate-interview'),
    path('jobs/apply/', ApplyJobView.as_view(), name='apply-job'),
    path('jobs/log-violation/', LogProctoringViolationView.as_view(), name='log-violation'),
]
