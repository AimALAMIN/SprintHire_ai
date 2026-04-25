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
    AICombinedEvaluationView,
    ApplyJobView,
    LogProctoringViolationView,
    RoomScanView,
    CodingChallengeView,
    ScheduledInterviewListCreateView,
    ScheduledInterviewDetailView
)
from .recommendations import CourseRecommendationView
from .learning_views import LearningRoadmapView, SkillProgressView
from .graph_views import SkillGraphView
from .verification_views import SkillQuizView, VerifyMasteryView

urlpatterns = [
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
    path('jobs/evaluate-combined/', AICombinedEvaluationView.as_view(), name='evaluate-combined'),
    path('jobs/apply/', ApplyJobView.as_view(), name='apply-job'),
    path('jobs/log-violation/', LogProctoringViolationView.as_view(), name='log-violation'),
    path('jobs/room-scan/', RoomScanView.as_view(), name='room-scan'),
    path('jobs/coding-challenge/', CodingChallengeView.as_view(), name='coding-challenge'),
    path('jobs/courses/recommend/', CourseRecommendationView.as_view(), name='course-recommend'),
    
    # Scheduled Interviews
    path('jobs/scheduled/', ScheduledInterviewListCreateView.as_view(), name='scheduled-interviews'),
    path('jobs/scheduled/<int:pk>/', ScheduledInterviewDetailView.as_view(), name='scheduled-interview-detail'),

    # Skills and Learning Paths
    path('learning/roadmaps/', LearningRoadmapView.as_view(), name='learning-roadmaps'),
    path('learning/progress/', SkillProgressView.as_view(), name='skill-progress'),
    path('learning/skill-graph/', SkillGraphView.as_view(), name='skill-graph'),
    
    # Verification
    path('learning/verify/quiz/', SkillQuizView.as_view(), name='skill-quiz'),
    path('learning/verify/submit/', VerifyMasteryView.as_view(), name='skill-verify'),
]
