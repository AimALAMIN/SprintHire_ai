import jwt
from datetime import datetime, timedelta, timezone
from django.conf import settings
from rest_framework.exceptions import AuthenticationFailed

# Token expiration: 30 days by default
JWT_EXPIRATION_DAYS = getattr(settings, 'JWT_EXPIRATION_DAYS', 30)

def get_jwt_secret():
    """Returns the secret key used for signing JWT tokens."""
    return getattr(settings, 'JWT_SECRET_KEY', None) or settings.SECRET_KEY

def generate_access_token(user, role=None):
    """
    Generates a standard HS256 JWT access token for a Django User.
    Contains user identification, email, and role information.
    """
    if role is None:
        if hasattr(user, 'profile') and user.profile and user.profile.role:
            role = user.profile.role
        elif hasattr(user, 'company_profile') and user.company_profile:
            role = 'company'
        elif hasattr(user, 'student_profile') and user.student_profile:
            role = 'student'
        else:
            role = 'student'

    now = datetime.now(timezone.utc)
    exp = now + timedelta(days=JWT_EXPIRATION_DAYS)

    payload = {
        'user_id': user.id,
        'username': user.username,
        'email': user.email or f"{user.username}@sprinthire.com",
        'role': role,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
        'iat': int(now.timestamp()),
        'exp': int(exp.timestamp()),
        'sub': str(user.id),
    }

    return jwt.encode(payload, get_jwt_secret(), algorithm='HS256')

def decode_access_token(token):
    """
    Decodes and validates an HS256 JWT token using the Django secret key.
    Raises AuthenticationFailed if expired or signature is invalid.
    """
    if not token:
        raise AuthenticationFailed('Authentication token is required.')

    try:
        payload = jwt.decode(
            token,
            get_jwt_secret(),
            algorithms=['HS256'],
            options={'verify_exp': True}
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise AuthenticationFailed('Authentication token has expired. Please log in again.')
    except jwt.InvalidTokenError as e:
        raise AuthenticationFailed(f'Invalid authentication token: {str(e)}')
    except Exception as e:
        raise AuthenticationFailed(f'Token validation error: {str(e)}')
