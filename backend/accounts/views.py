from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from .models import Profile, EmailOTP
from .serializers import ProfileSerializer
import random
from django.utils import timezone
from datetime import timedelta
from django.core.mail import send_mail
from django.conf import settings
import jwt
from django.contrib.auth.models import User
import requests
import uuid
import base64

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def test_auth_view(request):
    """
    Test endpoint to verify Supabase JWT authentication.
    """
    return Response({
        "message": "Authentication successful!",
        "user": request.user.profile.full_name or request.user.username,
        "email": request.user.email
    })

from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.decorators import api_view, permission_classes, parser_classes

@api_view(['GET', 'POST', 'PUT'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def profile_view(request):
    """
    Profile view to handle retrieval and update, including face photo.
    """
    profile, created = Profile.objects.get_or_create(user=request.user)
    
    # Manually handle parsers for function-based views if needed, 
    # but DRF's @api_view handles request.data well if we specify parsers
    # in settings or via some other way. However, for 100% certainty in multipart:
    if request.method == 'GET':
        serializer = ProfileSerializer(profile)
        return Response(serializer.data)
    
    elif request.method in ['POST', 'PUT']:
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            p = serializer.save()
            # Also update Django User's first/last name for compatibility
            if p.full_name:
                parts = p.full_name.split(' ', 1)
                request.user.first_name = parts[0]
                request.user.last_name = parts[1] if len(parts) > 1 else ""
                request.user.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)

@api_view(['POST'])
@permission_classes([AllowAny])
def request_otp(request):
    email = request.data.get('email')
    if not email:
        return Response({"error": "Email is required"}, status=400)
    
    otp = str(random.randint(100000, 999999))
    expires_at = timezone.now() + timedelta(minutes=10)
    
    EmailOTP.objects.create(email=email, otp=otp, expires_at=expires_at)
    
    # Send email using Resend with fallback to Django send_mail
    subject = f"{otp} is your SprintHire login code"
    message = f"Your login code is {otp}. It expires in 10 minutes."
    
    try:
        import resend
        if settings.RESEND_API_KEY:
            resend.api_key = settings.RESEND_API_KEY
            resend.Emails.send({
                "from": f"SprintHire <onboarding@resend.dev>", # Default sender for unverified domains
                "to": [email],
                "subject": subject,
                "html": f"<strong>Your login code is {otp}</strong>. It expires in 10 minutes."
            })
            return Response({"message": "OTP sent successfully via Resend"})
        else:
            raise Exception("Resend API key not configured")
    except Exception as e:
        print(f"Resend failed: {str(e)}, falling back to SMTP")
        try:
            send_mail(
                subject,
                message,
                settings.DEFAULT_FROM_EMAIL,
                [email],
                fail_silently=False,
            )
            return Response({"message": "OTP sent successfully via SMTP"})
        except Exception as smtp_e:
            return Response({"error": f"Failed to send email: {str(smtp_e)}"}, status=500)

@api_view(['POST'])
@permission_classes([AllowAny])
def verify_otp(request):
    email = request.data.get('email')
    otp = request.data.get('otp')
    
    if not email or not otp:
        return Response({"error": "Email and OTP are required"}, status=400)
    
    otp_record = EmailOTP.objects.filter(
        email=email, 
        otp=otp, 
        expires_at__gt=timezone.now()
    ).last()
    
    if not otp_record:
        return Response({"error": "Invalid or expired OTP"}, status=400)
    
    # OTP is valid, delete it
    otp_record.delete()
    
    # 1. Generate a deterministic password for this user
    import hashlib
    user_password = hashlib.sha256(f"{email}{settings.SECRET_KEY}".encode()).hexdigest()
    
    # 2. Sync with Supabase via REST API
    supabase_url = settings.SUPABASE_URL
    supabase_key = settings.SUPABASE_KEY # service_role key
    
    auth_url = f"{supabase_url}/auth/v1/token?grant_type=password"
    headers = {"apikey": supabase_key, "Content-Type": "application/json"}
    login_res = requests.post(auth_url, json={"email": email, "password": user_password}, headers=headers)
    
    if login_res.status_code != 200:
        # User might not exist, signup first
        requests.post(f"{supabase_url}/auth/v1/signup", json={"email": email, "password": user_password}, headers=headers)
        login_res = requests.post(auth_url, json={"email": email, "password": user_password}, headers=headers)
            
    if login_res.status_code == 200:
        data = login_res.json()
        User.objects.get_or_create(username=data['user']['id'], email=email)
        return Response({
            "session": {
                "access_token": data['access_token'],
                "refresh_token": data['refresh_token'],
                "user": data['user']
            }
        })
    return Response({"error": "Failed to sync session"}, status=500)

@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    """
    Direct username/email and password login.
    Authenticates against Django User and returns valid JWT access token.
    """
    username_or_email = (request.data.get('username') or request.data.get('email') or '').strip()
    password = request.data.get('password', '')
    role = request.data.get('role', 'student')

    if not username_or_email or not password:
        return Response({"error": "Username/email and password are required."}, status=400)

    # 1. Check Django User database
    user = User.objects.filter(username=username_or_email).first()
    if not user and '@' in username_or_email:
        user = User.objects.filter(email=username_or_email).first()
    if not user and not '@' in username_or_email:
        user = User.objects.filter(email=f"{username_or_email.lower()}@sprinthire.com").first()

    if user and user.check_password(password):
        profile, _ = Profile.objects.get_or_create(user=user)
        if role and profile.role != role:
            profile.role = role
            profile.save()

        secret = getattr(settings, 'SUPABASE_JWT_SECRET', None) or 'sprinthire-jwt-secret-key'
        payload = {
            'sub': str(user.username),
            'email': user.email or f"{user.username}@sprinthire.com",
            'role': 'authenticated',
            'exp': int((timezone.now() + timedelta(days=30)).timestamp())
        }
        token = jwt.encode(payload, secret, algorithm='HS256')

        return Response({
            "access_token": token,
            "user": {
                "id": user.username,
                "email": user.email,
                "role": profile.role,
                "full_name": profile.full_name or user.username
            }
        })

    # 2. Try Supabase REST auth fallback
    supabase_url = getattr(settings, 'SUPABASE_URL', '')
    supabase_key = getattr(settings, 'SUPABASE_KEY', '')
    if supabase_url and supabase_key:
        email = username_or_email if '@' in username_or_email else f"{username_or_email.lower()}@sprinthire.com"
        auth_url = f"{supabase_url.rstrip('/')}/auth/v1/token?grant_type=password"
        headers = {"apikey": supabase_key, "Content-Type": "application/json"}
        try:
            sb_res = requests.post(auth_url, json={"email": email, "password": password}, headers=headers, timeout=5)
            if sb_res.status_code == 200:
                data = sb_res.json()
                sb_user = data.get('user', {})
                d_user, _ = User.objects.get_or_create(username=sb_user.get('id', email), defaults={'email': email})
                p, _ = Profile.objects.get_or_create(user=d_user)
                if role:
                    p.role = role
                    p.save()
                return Response({
                    "access_token": data.get('access_token'),
                    "user": {
                        "id": d_user.username,
                        "email": email,
                        "role": p.role
                    }
                })
        except Exception as e:
            print(f"[LoginView] Supabase fallback: {e}")

    return Response({"error": "Invalid username or password."}, status=401)

@api_view(['POST'])
@permission_classes([AllowAny])
def signup_view(request):
    """
    Direct user registration with username/email and password.
    """
    username_or_email = (request.data.get('username') or request.data.get('email') or '').strip()
    password = request.data.get('password', '')
    role = request.data.get('role', 'student')
    full_name = request.data.get('full_name', '')

    if not username_or_email or not password:
        return Response({"error": "Username/email and password are required."}, status=400)

    email = username_or_email if '@' in username_or_email else f"{username_or_email.lower()}@sprinthire.com"
    username = username_or_email.split('@')[0] if '@' in username_or_email else username_or_email

    if User.objects.filter(username=username).exists():
        return Response({"error": "Username already taken."}, status=400)

    user = User.objects.create_user(username=username, email=email, password=password)
    profile, _ = Profile.objects.get_or_create(user=user)
    profile.role = role
    if full_name:
        profile.full_name = full_name
    profile.save()

    secret = getattr(settings, 'SUPABASE_JWT_SECRET', None) or 'sprinthire-jwt-secret-key'
    payload = {
        'sub': str(user.username),
        'email': email,
        'role': 'authenticated',
        'exp': int((timezone.now() + timedelta(days=30)).timestamp())
    }
    token = jwt.encode(payload, secret, algorithm='HS256')

    # Also register in Supabase in background
    supabase_url = getattr(settings, 'SUPABASE_URL', '')
    supabase_key = getattr(settings, 'SUPABASE_KEY', '')
    if supabase_url and supabase_key:
        try:
            requests.post(
                f"{supabase_url.rstrip('/')}/auth/v1/signup",
                json={"email": email, "password": password},
                headers={"apikey": supabase_key},
                timeout=5
            )
        except Exception:
            pass

    return Response({
        "access_token": token,
        "user": {
            "id": user.username,
            "email": email,
            "role": role,
            "full_name": profile.full_name
        }
    }, status=201)

