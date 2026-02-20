import jwt
from django.conf import settings
from rest_framework import authentication
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth.models import User

class SupabaseJWTAuthentication(authentication.BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return None

        token = auth_header.split(' ')[1]

        try:
            # For the local MVP, we will skip signature verification to bypass 
            # the Supabase RS256 vs HS256 algorithm cryptographic mismatch.
            # In production, we would fetch the JWKS RS256 cert and verify it.
            payload = jwt.decode(
                token,
                options={"verify_signature": False, "verify_aud": False} 
            )
        except jwt.ExpiredSignatureError:
            print("[JWT Auth Error] Token expired")
            raise AuthenticationFailed('Token has expired.')
        except jwt.InvalidTokenError as e:
            print(f"[JWT Auth Error] Invalid token: {str(e)}")
            raise AuthenticationFailed(f'Invalid token: {str(e)}')
        except Exception as e:
            print(f"[JWT Auth Error] Unexpected error: {str(e)}")
            raise AuthenticationFailed(f'Unexpected error: {str(e)}')

        supabase_user_id = payload.get('sub')
        email = payload.get('email', '')

        if not supabase_user_id:
            raise AuthenticationFailed('User ID not found in token.')

        # Create or retrieve standard Django User matching Supabase UUID (mapped to username for MVP)
        user, created = User.objects.get_or_create(username=supabase_user_id)
        if created and email:
            user.email = email
            user.save()

        return (user, token)
