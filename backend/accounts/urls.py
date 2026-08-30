from django.urls import path
from .views import (
    test_auth_view,
    me_view,
    profile_view,
    login_view,
    signup_view,
    request_otp,
    verify_otp,
)

urlpatterns = [
    path('test/', test_auth_view, name="test_auth"),
    path('me/', me_view, name="me"),
    path('profile/', profile_view, name="profile"),
    path('login/', login_view, name="login"),
    path('signup/', signup_view, name="signup"),
    path('request-otp/', request_otp, name="request_otp"),
    path('verify-otp/', verify_otp, name="verify_otp"),
]
