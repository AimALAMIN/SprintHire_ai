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
    LogProctoringViolationView,
    ScheduledInterviewListCreateView,
    ScheduledInterviewDetailView
)

urlpatterns = [
    path('company/profile/', CompanyProfileView.as_view(), name='company-profile'),
    path('company/jobs/', CompanyJobListView.as_view(), name='company-jobs'),
    path('company/jobs/<int:pk>/', CompanyJobDetailView.as_view(), name='company-job-detail'),
    path('company/jobs/<int:pk>/applicants/', CompanyJobApplicantsView.as_view(), name='company-job-applicants'),
    path('public/', PublicJobListView.as_view(), name='public-jobs'),
    path('extract-skills/', ExtractSkillsView.as_view(), name='extract-skills'),
    path('match/', MatchJobsView.as_view(), name='match-jobs'),
    path('generate-next-question/', GenerateNextQuestionView.as_view(), name='generate-next-question'),
    path('evaluate-interview/', AIInterviewEvaluationView.as_view(), name='evaluate-interview'),
    path('apply/', ApplyJobView.as_view(), name='apply-job'),
    path('log-violation/', LogProctoringViolationView.as_view(), name='log-violation'),
    path('scheduled/', ScheduledInterviewListCreateView.as_view(), name='scheduled-interviews'),
    path('scheduled/<int:pk>/', ScheduledInterviewDetailView.as_view(), name='scheduled-interview-detail'),
]
