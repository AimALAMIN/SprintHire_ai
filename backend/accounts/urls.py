from django.urls import path
from .views import test_auth_view, profile_view

urlpatterns = [
    path('test/', test_auth_view, name="test_auth"),
    path('profile/', profile_view, name="profile"),
]
