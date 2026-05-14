import jwt
from django.conf import settings
from rest_framework import authentication
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth.models import User

class SupabaseJWTAuthentication(authentication.BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        token = None
        
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]
        else:
            token = request.GET.get('token')

        if not token:
            return None

        try:
            header = jwt.get_unverified_header(token)
            alg = header.get('alg')

            # Enable signature verification using SUPABASE_JWT_SECRET
            secret = getattr(settings, 'SUPABASE_JWT_SECRET', None)
            is_placeholder = not secret or secret == 'your-supabase-jwt-secret-here'

            if is_placeholder:
                # Fallback to unverified for local dev
                payload = jwt.decode(
                    token,
                    options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                )
            else:
                # When secret is provided, try to verify signature
                try:
                    # Supabase secrets are usually HS256. If the token says ES256, 
                    # it often means the user is using a custom auth provider 
                    # or there's a configuration mismatch.
                    # We'll try to decode with the provided secret and algorithms.
                    payload = jwt.decode(
                        token,
                        secret,
                        algorithms=["HS256", "RS256", "ES256"],
                        options={"verify_aud": False}
                    )
                except (ValueError, TypeError, jwt.PyJWTError) as e:
                    # If verification fails (e.g. malformed PEM for ES256), log and fallback
                    if settings.DEBUG:
                        payload = jwt.decode(
                            token,
                            options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                        )
                    else:
                        raise AuthenticationFailed(f'Invalid token signature: {str(e)}')
        except jwt.ExpiredSignatureError:
            raise AuthenticationFailed('Token has expired.')
        except Exception as e:
            # Catch-all for any other decoding errors
            raise AuthenticationFailed(f'Invalid token: {str(e)}')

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
