from rest_framework import authentication
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth.models import User
from .jwt_utils import decode_access_token

class CustomJWTAuthentication(authentication.BaseAuthentication):
    """
    Standalone Custom JWT Authentication.
    Validates HS256 tokens signed by Django and resolves to the Django User model.
    """
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        token = None

        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]
        elif auth_header and auth_header.startswith('Token '):
            token = auth_header.split(' ')[1]
        else:
            token = request.GET.get('token')

        if not token:
            return None

        payload = decode_access_token(token)
        
        user_id = payload.get('user_id') or payload.get('sub')
        username = payload.get('username')

        user = None
        if user_id:
            try:
                # Try finding by primary key (int or str)
                user = User.objects.filter(id=int(user_id)).first()
            except (ValueError, TypeError):
                user = User.objects.filter(username=str(user_id)).first()

        if not user and username:
            user = User.objects.filter(username=username).first()

        if not user:
            # Fallback by email if sub was an email or UUID
            email = payload.get('email')
            if email:
                user = User.objects.filter(email=email).first()

        if not user:
            raise AuthenticationFailed('User matching token was not found.')

        if not user.is_active:
            raise AuthenticationFailed('User account is disabled.')

        return (user, token)

    def authenticate_header(self, request):
        return 'Bearer realm="api"'


# Backward-compatible alias
SupabaseJWTAuthentication = CustomJWTAuthentication
