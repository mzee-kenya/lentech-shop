from rest_framework import serializers

from .models import ContactMessage, NewsletterSubscriber


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["name", "email", "topic", "message"]


class NewsletterSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["email"]


class NewsletterUnsubscribeSerializer(serializers.Serializer):
    email = serializers.EmailField()


class AdminContactMessageSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = ContactMessage
        fields = ["id", "name", "email", "topic", "message", "status", "createdAt"]


class AdminNewsletterSubscriberSerializer(serializers.ModelSerializer):
    isActive = serializers.BooleanField(source="is_active", read_only=True)
    subscribedAt = serializers.DateTimeField(source="subscribed_at", read_only=True)

    class Meta:
        model = NewsletterSubscriber
        fields = ["email", "isActive", "subscribedAt"]
