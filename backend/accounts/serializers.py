from django.contrib.auth.forms import PasswordResetForm
from django.contrib.auth.password_validation import validate_password
from django.conf import settings
from django.db import transaction
from urllib.parse import urlsplit
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import CustomerProfile, DeliveryAddress, User


def validate_kenyan_phone(value: str) -> str:
    if not value.strip():
        return ""
    digits = "".join(character for character in value if character.isdigit())
    if not 9 <= len(digits) <= 12:
        raise serializers.ValidationError("Enter a valid Kenyan phone number.")
    return value.strip()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    confirmPassword = serializers.CharField(write_only=True)
    fullName = serializers.CharField(source="full_name", max_length=180)
    phone = serializers.CharField(source="phone_number", required=False, allow_blank=True, validators=[validate_kenyan_phone])

    class Meta:
        model = User
        fields = ["id", "email", "fullName", "phone", "password", "confirmPassword"]
        read_only_fields = ["id"]

    def validate(self, attrs: dict) -> dict:
        if attrs["password"] != attrs.pop("confirmPassword"):
            raise serializers.ValidationError({"confirmPassword": "Passwords do not match."})
        return attrs

    @transaction.atomic
    def create(self, validated_data: dict) -> User:
        password = validated_data.pop("password")
        validated_data["role"] = User.Role.CUSTOMER
        user = User.objects.create_user(password=password, **validated_data)
        CustomerProfile.objects.create(user=user)
        return user


class UserSerializer(serializers.ModelSerializer):
    fullName = serializers.CharField(source="full_name", read_only=True)
    phone = serializers.CharField(source="phone_number", read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "fullName", "phone", "role", "date_joined", "is_active"]
        read_only_fields = fields


class ProfileUpdateSerializer(serializers.ModelSerializer):
    fullName = serializers.CharField(source="full_name", max_length=180, required=False)
    phone = serializers.CharField(source="phone_number", required=False, allow_blank=True, validators=[validate_kenyan_phone])

    class Meta:
        model = User
        fields = ["fullName", "phone"]


class LoginTokenSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user: User):
        token = super().get_token(user)
        token["role"] = user.role
        return token

    def validate(self, attrs: dict) -> dict:
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_new_password(self, value: str) -> str:
        validate_password(value, self.context["request"].user)
        return value

    def validate(self, attrs: dict) -> dict:
        if not self.context["request"].user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "The current password is incorrect."})
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def save(self) -> None:
        form = PasswordResetForm(data=self.validated_data)
        if form.is_valid():
            form.save(
                request=self.context.get("request"),
                domain_override=urlsplit(settings.FRONTEND_URL).netloc,
                use_https=self.context.get("request").is_secure(),
                email_template_name="registration/password_reset_email.html",
                extra_email_context={"frontend_url": settings.FRONTEND_URL.rstrip("/")},
            )


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, validators=[validate_password])


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryAddress
        fields = ["id", "label", "county", "town", "estate", "street", "instructions", "is_default", "created_at"]
        read_only_fields = ["id", "created_at"]

    def create(self, validated_data: dict) -> DeliveryAddress:
        return DeliveryAddress.objects.create(user=self.context["request"].user, **validated_data)

    def update(self, instance: DeliveryAddress, validated_data: dict) -> DeliveryAddress:
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        return instance
