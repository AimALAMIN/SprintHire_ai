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
            # Debug: Log the token header to see the algorithm
            header = jwt.get_unverified_header(token)
            alg = header.get('alg')
            print(f"[JWT Debug] Header: {header}", flush=True)
            print(f"[JWT Debug] Algorithm in token: {alg}", flush=True)

            # Enable signature verification using SUPABASE_JWT_SECRET
            secret = getattr(settings, 'SUPABASE_JWT_SECRET', None)
            is_placeholder = not secret or secret == 'your-supabase-jwt-secret-here'
            print(f"[JWT Debug] Secret is placeholder: {is_placeholder}", flush=True)

            if is_placeholder:
                # Fallback to unverified for local dev
                print("[JWT Auth Warning] SUPABASE_JWT_SECRET not set correctly. Skipping verification.", flush=True)
                payload = jwt.decode(
                    token,
                    options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                )
            else:
                # When secret is provided, try to verify signature
                print(f"[JWT Debug] Attempting verification with alg: {alg}", flush=True)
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
                    print(f"[JWT Auth Warning] Verification failed ({type(e).__name__}: {str(e)}).", flush=True)
                    if settings.DEBUG:
                        print("[JWT Auth Warning] DEBUG=True, falling back to unverified payload.", flush=True)
                        payload = jwt.decode(
                            token,
                            options={"verify_signature": False, "verify_aud": False, "verify_alg": False} 
                        )
                    else:
                        raise AuthenticationFailed(f'Invalid token signature: {str(e)}')
        except jwt.ExpiredSignatureError:
            print("[JWT Auth Error] Token expired", flush=True)
            raise AuthenticationFailed('Token has expired.')
        except Exception as e:
            # Catch-all for any other decoding errors
            print(f"[JWT Auth Error] Decode unexpected error: {str(e)}", flush=True)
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
