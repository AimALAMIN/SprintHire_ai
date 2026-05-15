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
    AptitudeAssessmentView,
    ScheduledInterviewListCreateView,
    ScheduledInterviewDetailView,
    ExecuteCodeView
)
from .recommendations import CourseRecommendationView
from .learning_views import (
    LearningRoadmapView, 
    SkillProgressView, 
    UpdateRoadmapNodeStatusView, 
    AddCourseToRoadmapView,
    DeleteLearningRoadmapView
)
from .graph_views import SkillGraphView
from .verification_views import SkillQuizView, VerifyMasteryView

urlpatterns = [
    path('company/profile/', CompanyProfileView.as_view(), name='company-profile'),
    path('company/jobs/', CompanyJobListView.as_view(), name='company-jobs'),
    path('company/jobs/<int:pk>/', CompanyJobDetailView.as_view(), name='company-job-detail'),
    path('company/jobs/<int:pk>/applicants/', CompanyJobApplicantsView.as_view(), name='company-job-applicants'),
    # Student Application AI Endpoints
    path('public/', PublicJobListView.as_view(), name='public-jobs'),
    path('extract-skills/', ExtractSkillsView.as_view(), name='extract-skills'),
    path('match/', MatchJobsView.as_view(), name='match-jobs'),
    path('generate-next-question/', GenerateNextQuestionView.as_view(), name='generate-next-question'),
    path('evaluate-interview/', AIInterviewEvaluationView.as_view(), name='evaluate-interview'),
    path('evaluate-combined/', AICombinedEvaluationView.as_view(), name='evaluate-combined'),
    path('apply/', ApplyJobView.as_view(), name='apply-job'),
    path('log-violation/', LogProctoringViolationView.as_view(), name='log-violation'),
    path('room-scan/', RoomScanView.as_view(), name='room-scan'),
    path('coding-challenge/', CodingChallengeView.as_view(), name='coding-challenge'),
    path('aptitude-assessment/', AptitudeAssessmentView.as_view(), name='aptitude-assessment'),
    path('execute-code/', ExecuteCodeView.as_view(), name='execute-code'),
    path('courses/recommend/', CourseRecommendationView.as_view(), name='course-recommend'),
    path('learning/roadmap/update-node/', UpdateRoadmapNodeStatusView.as_view(), name='update-roadmap-node'),
    path('learning/roadmap/add-course/', AddCourseToRoadmapView.as_view(), name='add-course-to-roadmap'),
    
    # Scheduled Interviews
    path('scheduled/', ScheduledInterviewListCreateView.as_view(), name='scheduled-interviews'),
    path('scheduled/<int:pk>/', ScheduledInterviewDetailView.as_view(), name='scheduled-interview-detail'),

    # Skills and Learning Paths
    path('learning/roadmaps/', LearningRoadmapView.as_view(), name='learning-roadmaps'),
    path('learning/roadmaps/<int:pk>/', DeleteLearningRoadmapView.as_view(), name='delete-roadmap'),
    path('learning/progress/', SkillProgressView.as_view(), name='skill-progress'),
    path('learning/skill-graph/', SkillGraphView.as_view(), name='skill-graph'),
    
    # Verification
    path('learning/verify/quiz/', SkillQuizView.as_view(), name='skill-quiz'),
    path('learning/verify/submit/', VerifyMasteryView.as_view(), name='skill-verify'),
]
