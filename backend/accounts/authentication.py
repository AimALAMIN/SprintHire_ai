import jwt
from jwt import PyJWKClient
from django.conf import settings
from rest_framework import authentication
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth.models import User

_jwks_client = None

def get_jwks_client():
    global _jwks_client
    if _jwks_client is None:
        supabase_url = getattr(settings, 'SUPABASE_URL', '')
        if supabase_url:
            jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
            _jwks_client = PyJWKClient(jwks_url, cache_keys=True, max_cached_keys=16)
    return _jwks_client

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
            alg = header.get('alg', 'HS256')
            secret = getattr(settings, 'SUPABASE_JWT_SECRET', None)
            is_placeholder = not secret or secret == 'your-supabase-jwt-secret-here'

            if is_placeholder:
                # Fallback to unverified for local dev when secret is not provided
                payload = jwt.decode(
                    token,
                    options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                )
            elif alg in ['ES256', 'RS256', 'EdDSA']:
                # Supabase uses asymmetric signing (ES256/RS256) with JWKS endpoint
                try:
                    jwks_client = get_jwks_client()
                    if jwks_client:
                        signing_key = jwks_client.get_signing_key_from_jwt(token)
                        payload = jwt.decode(
                            token,
                            signing_key.key,
                            algorithms=[alg],
                            options={"verify_aud": False}
                        )
                    else:
                        raise ValueError("SUPABASE_URL is required for JWKS verification")
                except Exception as jwks_err:
                    if settings.DEBUG:
                        payload = jwt.decode(
                            token,
                            options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                        )
                    else:
                        raise AuthenticationFailed(f'Asymmetric token verification failed: {str(jwks_err)}')
            else:
                # Symmetric HS256 verification using SUPABASE_JWT_SECRET
                try:
                    payload = jwt.decode(
                        token,
                        secret,
                        algorithms=["HS256"],
                        options={"verify_aud": False}
                    )
                except Exception as hs_err:
                    if settings.DEBUG:
                        payload = jwt.decode(
                            token,
                            options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                        )
                    else:
                        raise AuthenticationFailed(f'HS256 token verification failed: {str(hs_err)}')
        except jwt.ExpiredSignatureError:
            raise AuthenticationFailed('Token has expired.')
        except AuthenticationFailed:
            raise
        except Exception as e:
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

