from django.urls import path
from .views import test_auth_view, profile_view, request_otp, verify_otp

urlpatterns = [
    path('test/', test_auth_view, name="test_auth"),
    path('profile/', profile_view, name="profile"),
    path('request-otp/', request_otp, name="request_otp"),
    path('verify-otp/', verify_otp, name="verify_otp"),
]
