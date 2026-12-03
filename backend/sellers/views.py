from django.db.models import Count, F, Sum
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsApprovedSeller, IsPlatformAdmin
from catalog.models import Product
from catalog.serializers import ProductManageSerializer
from commerce.models import Order, OrderItem
from commerce.serializers import OrderSerializer

from .models import SellerProfile
from .serializers import SellerApplicationSerializer, SellerOrderStatusSerializer, SellerProfileSerializer


class SellerApplicationView(generics.CreateAPIView):
    serializer_class = SellerApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def create(self, request, *args, **kwargs):
        if request.user.role != request.user.Role.CUSTOMER:
            raise PermissionDenied("Only customer accounts can submit a seller application.")
        if SellerProfile.objects.filter(user=request.user).exists():
            raise PermissionDenied("A seller application already exists for this account.")
        return super().create(request, *args, **kwargs)


class SellerProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = SellerProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self) -> SellerProfile:
        if not hasattr(self.request.user, "seller_profile"):
            raise PermissionDenied("Submit a seller application first.")
        return self.request.user.seller_profile

    def get_serializer_class(self):
        if self.request.method in {"PUT", "PATCH"}:
            return SellerProfileSerializer
        return SellerProfileSerializer

    def update(self, request, *args, **kwargs):
        if not IsApprovedSeller().has_permission(request, self):
            raise PermissionDenied("Only approved sellers can update seller profile details.")
        return super().update(request, *args, **kwargs)


class SellerProductListCreateView(generics.ListCreateAPIView):
    serializer_class = ProductManageSerializer
    permission_classes = [IsApprovedSeller]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Product.objects.none()
        return Product.objects.filter(seller__user=self.request.user).select_related("category", "seller")

    def perform_create(self, serializer):
        serializer.save(seller=self.request.user.seller_profile, status=Product.Status.PENDING)


class SellerProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ProductManageSerializer
    permission_classes = [IsApprovedSeller]
    lookup_field = "slug"

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Product.objects.none()
        return Product.objects.filter(seller__user=self.request.user).select_related("category", "seller")

    def perform_update(self, serializer):
        serializer.save(status=Product.Status.PENDING)


class SellerOrdersView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsApprovedSeller]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return Order.objects.filter(items__product__seller__user=self.request.user).distinct().prefetch_related("items", "delivery_method")


class SellerOrderStatusView(APIView):
    permission_classes = [IsApprovedSeller]

    @extend_schema(request=SellerOrderStatusSerializer, responses=OrderSerializer)
    def patch(self, request, reference: str):
        order = get_object_or_404(
            Order.objects.filter(items__product__seller__user=request.user).distinct(),
            reference=reference,
        )
        serializer = SellerOrderStatusSerializer(
            data=request.data,
            context={"request": request, "order": order},
        )
        serializer.is_valid(raise_exception=True)
        order.status = serializer.validated_data["status"]
        order.save(update_fields=["status", "updated_at"])
        return Response(OrderSerializer(order, context={"request": request}).data)


class SellerMetricsView(APIView):
    permission_classes = [IsApprovedSeller]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        seller = request.user.seller_profile
        products = Product.objects.filter(seller=seller)
        order_items = OrderItem.objects.filter(
            product__seller=seller,
            order__status__in=[Order.Status.CONFIRMED, Order.Status.PROCESSING, Order.Status.SHIPPED, Order.Status.DELIVERED],
        )
        summary = order_items.aggregate(
            units_sold=Sum("quantity"),
            gross_sales=Sum(F("unit_price") * F("quantity")),
            order_count=Count("order", distinct=True),
        )
        return Response(
            {
                "productCount": products.count(),
                "pendingProducts": products.filter(status=Product.Status.PENDING).count(),
                "lowStockCount": products.filter(stock__lte=5).count(),
                "unitsSold": summary["units_sold"] or 0,
                "grossSales": str(summary["gross_sales"] or 0),
                "orderCount": summary["order_count"] or 0,
            }
        )


class SellerAdminListView(generics.ListAPIView):
    serializer_class = SellerProfileSerializer
    permission_classes = [IsPlatformAdmin]
    queryset = SellerProfile.objects.select_related("user").all()
