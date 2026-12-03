from django.db import transaction
from rest_framework import serializers

from accounts.serializers import UserSerializer, validate_kenyan_phone
from catalog.models import Product
from catalog.serializers import ProductManageSerializer
from commerce.models import Order, OrderItem
from commerce.serializers import OrderSerializer

from .models import SellerProfile


class SellerApplicationSerializer(serializers.ModelSerializer):
    businessName = serializers.CharField(source="business_name", max_length=180)
    businessDescription = serializers.CharField(source="business_description", required=False, allow_blank=True)
    contactEmail = serializers.EmailField(source="contact_email")
    contactPhone = serializers.CharField(source="contact_phone", validators=[validate_kenyan_phone])

    class Meta:
        model = SellerProfile
        fields = ["businessName", "businessDescription", "contactEmail", "contactPhone"]

    @transaction.atomic
    def create(self, validated_data: dict) -> SellerProfile:
        user = self.context["request"].user
        user.role = user.Role.SELLER
        user.save(update_fields=["role"])
        return SellerProfile.objects.create(user=user, **validated_data)


class SellerProfileSerializer(serializers.ModelSerializer):
    businessName = serializers.CharField(source="business_name")
    businessDescription = serializers.CharField(source="business_description")
    contactEmail = serializers.EmailField(source="contact_email")
    contactPhone = serializers.CharField(source="contact_phone")
    approvalStatus = serializers.CharField(source="approval_status", read_only=True)
    registrationDate = serializers.DateTimeField(source="registration_date", read_only=True)
    user = UserSerializer(read_only=True)

    class Meta:
        model = SellerProfile
        fields = [
            "id", "user", "businessName", "businessDescription", "contactEmail",
            "contactPhone", "approvalStatus", "registrationDate",
        ]
        read_only_fields = ["id", "user", "approvalStatus", "registrationDate"]


class SellerProductSerializer(ProductManageSerializer):
    class Meta(ProductManageSerializer.Meta):
        read_only_fields = ["id", "slug", "status", "is_featured"]


class SellerOrderStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[Order.Status.PROCESSING, Order.Status.SHIPPED, Order.Status.DELIVERED])

    def validate_status(self, value):
        order: Order = self.context["order"]
        allowed = {
            Order.Status.CONFIRMED: {Order.Status.PROCESSING},
            Order.Status.PROCESSING: {Order.Status.SHIPPED},
            Order.Status.SHIPPED: {Order.Status.DELIVERED},
        }
        order_item_product_sellers = set(
            OrderItem.objects.filter(order=order).values_list("product__seller_id", flat=True)
        )
        seller_id = self.context["request"].user.seller_profile.pk
        if seller_id not in order_item_product_sellers:
            raise serializers.ValidationError("This order does not contain your products.")
        if value not in allowed.get(order.status, set()):
            raise serializers.ValidationError("This status transition is not permitted.")
        return value
