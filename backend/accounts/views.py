import random
import re
from datetime import timedelta
from django.utils import timezone
from django.conf import settings
from django.core.mail import send_mail
from django.contrib.auth.models import User
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response

from .models import Profile, EmailOTP
from .serializers import ProfileSerializer
from .jwt_utils import generate_access_token

def get_or_create_role_profiles(user, role, full_name=""):
    """Helper to ensure role-specific profiles (StudentProfile / CompanyProfile) exist."""
    try:
        if role == 'company':
            from jobs.models import CompanyProfile
            CompanyProfile.objects.get_or_create(
                user=user,
                defaults={'name': full_name or user.username}
            )
        else:
            from jobs.models import StudentProfile
            StudentProfile.objects.get_or_create(user=user)
    except Exception as e:
        print(f"[Accounts] Error creating role profile: {e}")

def format_user_data(user, profile):
    """Formats standard user and profile dictionary for API responses."""
    photo_url = None
    if profile.profile_photo:
        try:
            photo_url = profile.profile_photo.url
        except Exception:
            photo_url = None

    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "role": profile.role,
        "full_name": profile.full_name or user.get_full_name() or user.username,
        "profile_photo": photo_url,
        "is_staff": user.is_staff,
    }

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def test_auth_view(request):
    """
    Test endpoint to verify JWT authentication.
    """
    profile, _ = Profile.objects.get_or_create(user=request.user)
    return Response({
        "message": "Authentication successful!",
        "user": format_user_data(request.user, profile)
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_view(request):
    """
    Returns the currently authenticated user's profile and account information.
    """
    profile, _ = Profile.objects.get_or_create(user=request.user)
    return Response({
        "user": format_user_data(request.user, profile),
        "profile": ProfileSerializer(profile).data
    })

@api_view(['GET', 'POST', 'PUT'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def profile_view(request):
    """
    Profile view to handle retrieval and update, including face photo and personal info.
    """
    profile, created = Profile.objects.get_or_create(user=request.user)

    if request.method == 'GET':
        serializer = ProfileSerializer(profile)
        return Response(serializer.data)

    elif request.method in ['POST', 'PUT']:
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            p = serializer.save()
            # Also update Django User's first/last name for compatibility
            if p.full_name:
                parts = p.full_name.strip().split(' ', 1)
                request.user.first_name = parts[0]
                request.user.last_name = parts[1] if len(parts) > 1 else ""
                request.user.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)

@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    """
    Direct login using email (or username) and password.
    Identifies the user primarily by email.
    """
    identifier = (request.data.get('email') or request.data.get('username') or '').strip()
    password = request.data.get('password', '')
    role = request.data.get('role')

    if not identifier or not password:
        return Response({"error": "Email and password are required."}, status=400)

    # 1. Lookup user primarily by email, fallback to username
    user = User.objects.filter(email__iexact=identifier).first()
    if not user:
        user = User.objects.filter(username__iexact=identifier).first()
    if not user and '@' not in identifier:
        user = User.objects.filter(email__iexact=f"{identifier.lower()}@sprinthire.com").first()

    if not user:
        return Response({
            "error": "No account found with this email. Please sign up to create one.",
            "code": "USER_NOT_FOUND",
            "email": identifier if '@' in identifier else ""
        }, status=404)

    if not user.check_password(password):
        return Response({
            "error": "Incorrect password. Please verify and try again.",
            "code": "INVALID_PASSWORD"
        }, status=401)

    if not user.is_active:
        return Response({"error": "This account is currently disabled."}, status=403)

    # Ensure Profile exists
    profile, _ = Profile.objects.get_or_create(user=user)
    if role and role in ['student', 'company'] and profile.role != role:
        profile.role = role
        profile.save()

    # Ensure role-specific profile exists
    get_or_create_role_profiles(user, profile.role, profile.full_name)

    # Generate standalone JWT token
    token = generate_access_token(user, role=profile.role)

    return Response({
        "access_token": token,
        "token_type": "bearer",
        "user": format_user_data(user, profile)
    })

@api_view(['POST'])
@permission_classes([AllowAny])
def signup_view(request):
    """
    Direct user registration with Email, Password (mandatory unique identifiers)
    and Username (for mentioning/display in app).
    """
    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password', '')
    username = (request.data.get('username') or '').strip()
    full_name = (request.data.get('full_name') or '').strip()
    role = request.data.get('role', 'student')

    # 1. Mandatory Email Validation
    if not email:
        return Response({"error": "Email is required."}, status=400)
    if '@' not in email or '.' not in email.split('@')[-1]:
        return Response({"error": "Please enter a valid email address."}, status=400)

    # Check for existing email (unique identifier)
    if User.objects.filter(email__iexact=email).exists():
        return Response({
            "error": "You already have an account with this email address.",
            "code": "USER_ALREADY_EXISTS",
            "email": email
        }, status=400)

    # 2. Mandatory Password Validation
    if not password:
        return Response({"error": "Password is required."}, status=400)
    if len(password) < 6:
        return Response({"error": "Password must be at least 6 characters long."}, status=400)

    # 3. Username for mentioning & in-app display
    if not username:
        # Auto-derive from email prefix if omitted
        username = email.split('@')[0]

    # Clean username for Django username field
    clean_username = re.sub(r'[^a-zA-Z0-9_.-]', '', username)
    if not clean_username:
        clean_username = email.split('@')[0]

    # Ensure Django username uniqueness behind the scenes
    base_username = clean_username
    counter = 1
    while User.objects.filter(username__iexact=clean_username).exists():
        clean_username = f"{base_username}_{counter}"
        counter += 1

    # Create Django User
    user = User.objects.create_user(
        username=clean_username,
        email=email,
        password=password
    )

    display_name = full_name or username

    if display_name:
        parts = display_name.split(' ', 1)
        user.first_name = parts[0]
        user.last_name = parts[1] if len(parts) > 1 else ""
        user.save()

    # Create Profile
    profile = Profile.objects.create(
        user=user,
        role=role if role in ['student', 'company'] else 'student',
        full_name=display_name
    )

    # Create role profile
    get_or_create_role_profiles(user, profile.role, profile.full_name)

    # Generate JWT token
    token = generate_access_token(user, role=profile.role)

    return Response({
        "access_token": token,
        "token_type": "bearer",
        "user": format_user_data(user, profile)
    }, status=201)

@api_view(['POST'])
@permission_classes([AllowAny])
def request_otp(request):
    """
    Generates and emails a 6-digit OTP code to the requested email.
    """
    email = (request.data.get('email') or '').strip().lower()
    if not email:
        return Response({"error": "Email is required"}, status=400)

    otp = str(random.randint(100000, 999999))
    expires_at = timezone.now() + timedelta(minutes=10)

    EmailOTP.objects.create(email=email, otp=otp, expires_at=expires_at)

    subject = f"{otp} is your SprintHire login code"
    message = f"Your login code is {otp}. It expires in 10 minutes."

    try:
        if getattr(settings, 'RESEND_API_KEY', None):
            import resend
            resend.api_key = settings.RESEND_API_KEY
            resend.Emails.send({
                "from": "SprintHire <onboarding@resend.dev>",
                "to": [email],
                "subject": subject,
                "html": f"<strong>Your login code is {otp}</strong>. It expires in 10 minutes."
            })
            return Response({"message": "OTP sent successfully via Resend"})
        else:
            raise Exception("Resend API key not configured")
    except Exception as e:
        print(f"[OTP] Resend fallback to SMTP: {e}")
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
    """
    Verifies the OTP code for an email and returns a JWT access token.
    Automatically creates the Django user and profile if new.
    """
    email = (request.data.get('email') or '').strip().lower()
    otp = (request.data.get('otp') or '').strip()
    role = request.data.get('role', 'student')

    if not email or not otp:
        return Response({"error": "Email and OTP are required"}, status=400)

    otp_record = EmailOTP.objects.filter(
        email=email,
        otp=otp,
        expires_at__gt=timezone.now()
    ).last()

    if not otp_record:
        return Response({"error": "Invalid or expired OTP code."}, status=400)

    # Valid OTP -> consume it
    otp_record.delete()

    # Find or create Django User
    user = User.objects.filter(email__iexact=email).first()
    if not user:
        base_username = email.split('@')[0]
        username = base_username
        counter = 1
        while User.objects.filter(username__iexact=username).exists():
            username = f"{base_username}_{counter}"
            counter += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=User.objects.make_random_password()
        )

    profile, _ = Profile.objects.get_or_create(user=user)
    if role and role in ['student', 'company'] and profile.role != role:
        profile.role = role
        profile.save()

    get_or_create_role_profiles(user, profile.role, profile.full_name)

    token = generate_access_token(user, role=profile.role)

    return Response({
        "access_token": token,
        "token_type": "bearer",
        "user": format_user_data(user, profile)
    })
