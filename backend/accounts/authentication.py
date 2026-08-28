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
            if secret:
                secret = secret.strip().strip('"\'')
            is_placeholder = not secret or secret == 'your-supabase-jwt-secret-here'

            payload = None

            # 1. Try Asymmetric JWKS (ES256, RS256, EdDSA)
            if alg in ['ES256', 'RS256', 'EdDSA']:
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
                except Exception as jwks_err:
                    print(f"[SupabaseJWTAuth] JWKS verification error for alg={alg}: {jwks_err}")

            # 2. Try Symmetric HMAC (HS256)
            if payload is None and not is_placeholder and secret:
                try:
                    payload = jwt.decode(
                        token,
                        secret,
                        algorithms=["HS256", "HS384", "HS512"],
                        options={"verify_aud": False}
                    )
                except Exception as hs_err:
                    print(f"[SupabaseJWTAuth] HS256 secret verification error: {hs_err}")

            # 3. Fallback: Verify directly with Supabase /auth/v1/user endpoint
            if payload is None:
                supabase_url = getattr(settings, 'SUPABASE_URL', '')
                supabase_key = getattr(settings, 'SUPABASE_KEY', '')
                if supabase_url and supabase_key:
                    try:
                        import requests
                        user_res = requests.get(
                            f"{supabase_url.rstrip('/')}/auth/v1/user",
                            headers={
                                "Authorization": f"Bearer {token}",
                                "apikey": supabase_key
                            },
                            timeout=5
                        )
                        if user_res.status_code == 200:
                            user_data = user_res.json()
                            payload = {
                                'sub': user_data.get('id'),
                                'email': user_data.get('email', '')
                            }
                    except Exception as rest_err:
                        print(f"[SupabaseJWTAuth] Supabase REST auth fallback error: {rest_err}")

            # 4. Fallback for Local Dev or Placeholder
            if payload is None and (is_placeholder or settings.DEBUG):
                payload = jwt.decode(
                    token,
                    options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                )

            if payload is None:
                raise AuthenticationFailed('Invalid or unverified token.')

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

