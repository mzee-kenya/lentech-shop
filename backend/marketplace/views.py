from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import generics, permissions, status
from rest_framework import serializers as drf_serializers
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import IsPlatformAdmin
from accounts.serializers import UserSerializer
from catalog.models import Category, Product, Review
from catalog.serializers import ProductManageSerializer
from commerce.models import Order, Payment
from sellers.models import SellerProfile
from sellers.serializers import SellerProfileSerializer

from .models import ContactMessage, NewsletterSubscriber
from .serializers import (
    AdminContactMessageSerializer,
    AdminNewsletterSubscriberSerializer,
    ContactMessageSerializer,
    NewsletterSerializer,
    NewsletterUnsubscribeSerializer,
)


class ContactMessageCreateView(generics.CreateAPIView):
    serializer_class = ContactMessageSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact"

    def create(self, request, *args, **kwargs):
        super().create(request, *args, **kwargs)
        return Response(
            {"detail": "Your message has been received."},
            status=status.HTTP_201_CREATED,
        )


class NewsletterSubscribeView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "newsletter"

    @extend_schema(request=NewsletterSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        serializer = NewsletterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        subscriber, created = NewsletterSubscriber.objects.get_or_create(
            email=serializer.validated_data["email"].lower(),
            defaults={"is_active": True},
        )
        if not subscriber.is_active:
            subscriber.is_active = True
            subscriber.subscribed_at = timezone.now()
            subscriber.save(update_fields=["is_active", "subscribed_at"])
        return Response(
            {"detail": "Subscription confirmed." if created or subscriber.is_active else "Subscription updated."},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class NewsletterUnsubscribeView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "newsletter"

    @extend_schema(request=NewsletterUnsubscribeSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        serializer = NewsletterUnsubscribeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        NewsletterSubscriber.objects.filter(email__iexact=serializer.validated_data["email"]).update(is_active=False)
        return Response({"detail": "If subscribed, this address has been unsubscribed."})


class AdminDashboardView(APIView):
    permission_classes = [IsPlatformAdmin]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        orders = Order.objects.exclude(status=Order.Status.CANCELLED)
        sales = orders.filter(payment_status=Order.PaymentStatus.PAID).aggregate(total=Sum("total"))["total"]
        return Response(
            {
                "customers": User.objects.filter(role=User.Role.CUSTOMER).count(),
                "sellers": SellerProfile.objects.count(),
                "pendingSellerApplications": SellerProfile.objects.filter(approval_status=SellerProfile.ApprovalStatus.PENDING).count(),
                "products": Product.objects.count(),
                "pendingProducts": Product.objects.filter(status=Product.Status.PENDING).count(),
                "orders": Order.objects.count(),
                "unresolvedPayments": Payment.objects.filter(status__in=[Payment.Status.PENDING, Payment.Status.INITIATED]).count(),
                "paidSales": str(sales or 0),
                "categories": Category.objects.count(),
                "unreviewedReviews": Review.objects.filter(is_approved=False).count(),
            }
        )


class AdminCustomerListView(generics.ListAPIView):
    permission_classes = [IsPlatformAdmin]
    serializer_class = UserSerializer
    queryset = User.objects.filter(role=User.Role.CUSTOMER).order_by("-date_joined")


class AdminCustomerStatusView(APIView):
    permission_classes = [IsPlatformAdmin]

    @extend_schema(
        request=inline_serializer(
            name="AdminCustomerStatusRequest",
            fields={"is_active": drf_serializers.BooleanField()},
        ),
        responses=OpenApiTypes.OBJECT,
    )
    def patch(self, request, pk: int):
        user = get_object_or_404(User, pk=pk, role=User.Role.CUSTOMER)
        if not isinstance(request.data.get("is_active"), bool):
            return Response({"is_active": ["A boolean is required."]}, status=status.HTTP_400_BAD_REQUEST)
        user.is_active = request.data["is_active"]
        user.save(update_fields=["is_active"])
        return Response({"id": user.pk, "is_active": user.is_active})


class AdminSellerApprovalView(APIView):
    permission_classes = [IsPlatformAdmin]

    @extend_schema(
        request=inline_serializer(
            name="AdminSellerApprovalRequest",
            fields={
                "approvalStatus": drf_serializers.ChoiceField(
                    choices=SellerProfile.ApprovalStatus.choices,
                )
            },
        ),
        responses=SellerProfileSerializer,
    )
    def patch(self, request, pk: int):
        seller = get_object_or_404(SellerProfile.objects.select_related("user"), pk=pk)
        approval_status = request.data.get("approvalStatus")
        allowed = {
            SellerProfile.ApprovalStatus.APPROVED,
            SellerProfile.ApprovalStatus.REJECTED,
            SellerProfile.ApprovalStatus.SUSPENDED,
            SellerProfile.ApprovalStatus.PENDING,
        }
        if approval_status not in allowed:
            return Response({"approvalStatus": ["Choose a valid approval status."]}, status=status.HTTP_400_BAD_REQUEST)
        seller.approval_status = approval_status
        seller.save(update_fields=["approval_status", "updated_at"])
        return Response(SellerProfileSerializer(seller, context={"request": request}).data)


class AdminSellerListView(generics.ListAPIView):
    permission_classes = [IsPlatformAdmin]
    serializer_class = SellerProfileSerializer
    queryset = SellerProfile.objects.select_related("user").all()


class AdminProductModerationView(APIView):
    permission_classes = [IsPlatformAdmin]

    @extend_schema(
        request=inline_serializer(
            name="AdminProductModerationRequest",
            fields={"status": drf_serializers.ChoiceField(choices=Product.Status.choices)},
        ),
        responses=OpenApiTypes.OBJECT,
    )
    def patch(self, request, slug: str):
        product = get_object_or_404(Product, slug=slug)
        new_status = request.data.get("status")
        if new_status not in Product.Status.values:
            return Response({"status": ["Choose a valid product status."]}, status=status.HTTP_400_BAD_REQUEST)
        if new_status == Product.Status.PUBLISHED and product.seller_id and product.seller.approval_status != SellerProfile.ApprovalStatus.APPROVED:
            return Response({"status": ["Only approved sellers can have published products."]}, status=status.HTTP_400_BAD_REQUEST)
        product.status = new_status
        product.save(update_fields=["status", "updated_at"])
        return Response({"id": product.slug, "status": product.status})


class AdminProductListView(generics.ListAPIView):
    permission_classes = [IsPlatformAdmin]
    serializer_class = ProductManageSerializer
    queryset = Product.objects.select_related("category", "seller").all()


class AdminReviewModerationView(APIView):
    permission_classes = [IsPlatformAdmin]

    @extend_schema(
        request=inline_serializer(
            name="AdminReviewModerationRequest",
            fields={"isApproved": drf_serializers.BooleanField()},
        ),
        responses=OpenApiTypes.OBJECT,
    )
    def patch(self, request, pk: int):
        review = get_object_or_404(Review, pk=pk)
        if not isinstance(request.data.get("isApproved"), bool):
            return Response({"isApproved": ["A boolean is required."]}, status=status.HTTP_400_BAD_REQUEST)
        review.is_approved = request.data["isApproved"]
        review.save(update_fields=["is_approved"])
        return Response({"id": review.pk, "isApproved": review.is_approved})


class AdminContactMessagesView(generics.ListAPIView):
    permission_classes = [IsPlatformAdmin]
    serializer_class = AdminContactMessageSerializer
    queryset = ContactMessage.objects.all()

    def list(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        data = [
            {"id": message.pk, "name": message.name, "email": message.email, "topic": message.topic,
             "message": message.message, "status": message.status, "createdAt": message.created_at}
            for message in (page if page is not None else self.get_queryset())
        ]
        return self.get_paginated_response(data) if page is not None else Response(data)


class AdminNewsletterListView(generics.ListAPIView):
    permission_classes = [IsPlatformAdmin]
    serializer_class = AdminNewsletterSubscriberSerializer
    queryset = NewsletterSubscriber.objects.all()

    def list(self, request, *args, **kwargs):
        page = self.paginate_queryset(self.get_queryset())
        data = [{"email": item.email, "isActive": item.is_active, "subscribedAt": item.subscribed_at} for item in (page if page is not None else self.get_queryset())]
        return self.get_paginated_response(data) if page is not None else Response(data)
