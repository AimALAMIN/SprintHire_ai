from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import Profile
from .serializers import ProfileSerializer

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def test_auth_view(request):
    """
    Test endpoint to verify Supabase JWT authentication.
    """
    return Response({
        "message": "Authentication successful!",
        "user": request.user.username,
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
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)
