from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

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
