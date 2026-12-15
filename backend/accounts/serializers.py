from datetime import date

from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenRefreshSerializer

from .models import Profile

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    is_guest = serializers.BooleanField(source="profile.is_guest", read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "is_guest"]
        read_only_fields = fields


class ProfileSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(
        source="user.first_name", max_length=150, required=False, allow_blank=True
    )
    last_name = serializers.CharField(
        source="user.last_name", max_length=150, required=False, allow_blank=True
    )
    email = serializers.EmailField(source="user.email", read_only=True)
    onboarded = serializers.BooleanField(read_only=True)
    height_cm = serializers.FloatField(min_value=50, max_value=300, allow_null=True, required=False)
    weight_kg = serializers.FloatField(min_value=20, max_value=500, allow_null=True, required=False)

    class Meta:
        model = Profile
        fields = [
            "first_name",
            "last_name",
            "email",
            "onboarded",
            "date_of_birth",
            "gender",
            "height_cm",
            "weight_kg",
            "experience",
            "favourite_type",
            "goal",
            "injuries",
            "notes",
        ]

    def validate_date_of_birth(self, value):
        if value and value > date.today():
            raise serializers.ValidationError("Date of birth cannot be in the future.")
        return value

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        for attr, value in user_data.items():
            setattr(instance.user, attr, value)
        if user_data:
            instance.user.save(update_fields=list(user_data))
        return super().update(instance, validated_data)


class GoogleCredentialSerializer(serializers.Serializer):
    credential = serializers.CharField()


class RefreshSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class RefreshTokenSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        try:
            return super().validate(attrs)
        except User.DoesNotExist as exc:
            raise AuthenticationFailed(
                self.error_messages["no_active_account"], "no_active_account"
            ) from exc
