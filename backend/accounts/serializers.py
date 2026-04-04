from rest_framework import serializers
from .models import Profile

class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = ['role', 'full_name', 'age', 'gender', 'phone_number', 'linkedin_url', 'github_url', 'portfolio_url', 'bio', 'profile_photo', 'updated_at']
        read_only_fields = ['updated_at']
