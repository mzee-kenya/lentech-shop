from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import secrets
from datetime import datetime
from decimal import Decimal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import requests
from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.permissions import IsPlatformAdmin
from catalog.models import Product
from catalog.views import published_products
from sellers.models import SellerProfile

from .models import Cart, CartItem, DeliveryMethod, Order, Payment, Wishlist, WishlistItem
from .serializers import (
    CartAddSerializer,
    CartItemSerializer,
    CartQuantitySerializer,
    CartSerializer,
    CheckoutSerializer,
    DeliveryMethodSerializer,
    OrderSerializer,
    WishlistAddSerializer,
    WishlistItemSerializer,
)
from .services import get_delivery_method, normalize_mpesa_phone, release_order_stock

logger = logging.getLogger("payments")


class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses=CartSerializer)
    def get(self, request):
        cart, _ = Cart.objects.get_or_create(customer=request.user)
        cart = Cart.objects.prefetch_related("items__product__category", "items__product__images").get(pk=cart.pk)
        return Response(CartSerializer(cart, context={"request": request}).data)


class CartItemListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses=CartItemSerializer(many=True))
    def get(self, request):
        cart = Cart.objects.filter(customer=request.user).first()
        if not cart:
            return Response([])
        return Response(CartSerializer(cart, context={"request": request}).data["items"])

    @extend_schema(request=CartAddSerializer, responses={201: CartSerializer})
    def post(self, request):
        serializer = CartAddSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        item = serializer.save()
        cart = Cart.objects.get(customer=request.user)
        data = CartSerializer(cart, context={"request": request}).data
        return Response(data, status=status.HTTP_201_CREATED)


class CartItemDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=CartQuantitySerializer, responses=CartSerializer)
    @transaction.atomic
    def patch(self, request, product_slug: str):
        item = get_object_or_404(
            CartItem.objects.select_for_update().select_related("product"),
            cart__customer=request.user,
            product__slug=product_slug,
        )
        serializer = CartQuantitySerializer(data=request.data, context={"item": item})
        serializer.is_valid(raise_exception=True)
        item.quantity = serializer.validated_data["quantity"]
        item.unit_price_snapshot = item.product.price
        item.save(update_fields=["quantity", "unit_price_snapshot"])
        cart = Cart.objects.get(customer=request.user)
        return Response(CartSerializer(cart, context={"request": request}).data)

    @extend_schema(responses={204: None})
    def delete(self, request, product_slug: str):
        get_object_or_404(CartItem, cart__customer=request.user, product__slug=product_slug).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CartClearView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={204: None})
    def delete(self, request):
        cart = Cart.objects.filter(customer=request.user).first()
        if cart:
            cart.items.all().delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        wishlist = Wishlist.objects.filter(customer=request.user).first()
        if not wishlist:
            return Response({"items": [], "productIds": []})
        items = wishlist.items.select_related("product", "product__category").prefetch_related("product__images")
        return Response(
            {
                "items": WishlistItemSerializer(items, many=True, context={"request": request}).data,
                "productIds": [item.product.slug for item in items],
            }
        )

    @extend_schema(
        request=WishlistAddSerializer,
        responses={200: WishlistItemSerializer, 201: WishlistItemSerializer},
    )
    def post(self, request):
        serializer = WishlistAddSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        wishlist, _ = Wishlist.objects.get_or_create(customer=request.user)
        item, created = WishlistItem.objects.get_or_create(
            wishlist=wishlist,
            product=serializer.context["product"],
        )
        result = WishlistItemSerializer(item, context={"request": request}).data
        return Response(result, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class WishlistItemView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={204: None, 404: OpenApiTypes.OBJECT})
    def delete(self, request, product_slug: str):
        deleted, _ = WishlistItem.objects.filter(
            wishlist__customer=request.user,
            product__slug=product_slug,
        ).delete()
        if not deleted:
            return Response({"detail": "Product was not in your wishlist."}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request, product_slug: str):
        return Response(
            {"saved": WishlistItem.objects.filter(wishlist__customer=request.user, product__slug=product_slug).exists()}
        )


class DeliveryMethodsView(generics.ListAPIView):
    serializer_class = DeliveryMethodSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        for code in DeliveryMethod.Code.values:
            get_delivery_method(code)
        return DeliveryMethod.objects.filter(is_active=True)


class OrderListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Order.objects.none()
        return Order.objects.filter(customer=self.request.user).prefetch_related("items", "delivery_method")

    def get_serializer_class(self):
        return CheckoutSerializer if self.request.method == "POST" else OrderSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        return Response(OrderSerializer(order, context={"request": request}).data, status=status.HTTP_201_CREATED)


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "reference"

    def get_queryset(self):
        queryset = Order.objects.prefetch_related("items", "delivery_method")
        if IsPlatformAdmin().has_permission(self.request, self):
            return queryset
        return queryset.filter(customer=self.request.user)


class CancelOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(request=None, responses=OrderSerializer)
    @transaction.atomic
    def post(self, request, reference: str):
        order = get_object_or_404(
            Order.objects.select_for_update().prefetch_related("items"),
            reference=reference,
            customer=request.user,
        )
        if order.status != Order.Status.PENDING or order.payment_status not in {
            Order.PaymentStatus.UNPAID,
            Order.PaymentStatus.FAILED,
        }:
            raise ValidationError({"detail": "Only unpaid pending orders can be cancelled."})
        release_order_stock(order)
        order.status = Order.Status.CANCELLED
        order.save(update_fields=["status", "updated_at"])
        order.payments.filter(status__in=[Payment.Status.INITIATED, Payment.Status.PENDING]).update(
            status=Payment.Status.CANCELLED,
            completed_at=timezone.now(),
        )
        return Response(OrderSerializer(order, context={"request": request}).data)


class AdminOrderViewSet(generics.ListAPIView):
    permission_classes = [IsPlatformAdmin]
    serializer_class = OrderSerializer
    queryset = Order.objects.select_related("customer", "delivery_method").prefetch_related("items")


class AdminOrderStatusView(APIView):
    permission_classes = [IsPlatformAdmin]

    @extend_schema(
        request=inline_serializer(
            name="AdminOrderStatusRequest",
            fields={"status": serializers.ChoiceField(choices=Order.Status.choices)},
        ),
        responses=OrderSerializer,
    )
    def patch(self, request, reference: str):
        order = get_object_or_404(Order, reference=reference)
        new_status = request.data.get("status")
        allowed = {
            Order.Status.PENDING: {Order.Status.CONFIRMED, Order.Status.CANCELLED},
            Order.Status.CONFIRMED: {Order.Status.PROCESSING, Order.Status.CANCELLED},
            Order.Status.PROCESSING: {Order.Status.SHIPPED, Order.Status.CANCELLED},
            Order.Status.SHIPPED: {Order.Status.DELIVERED},
        }
        if new_status not in Order.Status.values:
            raise ValidationError({"status": "Choose a valid order status."})
        if new_status not in allowed.get(order.status, set()):
            raise ValidationError({"status": f"Cannot move an order from {order.status} to {new_status}."})
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)
            if new_status == Order.Status.CANCELLED:
                if order.payment_status == Order.PaymentStatus.PAID:
                    raise ValidationError({"status": "Paid orders cannot be cancelled without a refund."})
                release_order_stock(order)
            order.status = new_status
            order.save(update_fields=["status", "updated_at"])
        return Response(OrderSerializer(order, context={"request": request}).data)


def _daraja_configuration_issues() -> list[str]:
    required_settings = (
        "MPESA_CONSUMER_KEY",
        "MPESA_CONSUMER_SECRET",
        "MPESA_SHORTCODE",
        "MPESA_PASSKEY",
        "MPESA_CALLBACK_SECRET",
    )
    issues = [name for name in required_settings if not getattr(settings, name)]
    callback = urlsplit(settings.MPESA_CALLBACK_URL)
    if not (
        callback.scheme == "https"
        and callback.netloc
        and callback.username is None
        and callback.password is None
    ):
        issues.append("MPESA_CALLBACK_URL (must be HTTPS with a host and no embedded credentials)")
    return issues


def _daraja_credentials_configured() -> bool:
    issues = _daraja_configuration_issues()
    if issues:
        logger.error("M-Pesa Daraja configuration is missing or invalid: %s", ", ".join(issues))
    return not issues


def _daraja_access_token() -> str:
    response = requests.get(
        f"{settings.MPESA_API_BASE_URL}/oauth/v1/generate?grant_type=client_credentials",
        auth=(settings.MPESA_CONSUMER_KEY, settings.MPESA_CONSUMER_SECRET),
        headers={"Accept": "application/json"},
        timeout=(5, 15),
    )
    response.raise_for_status()
    data = response.json()
    if not isinstance(data, dict):
        raise ValueError("Daraja OAuth response was not a JSON object.")
    token = data.get("access_token") if isinstance(data, dict) else None
    if not token:
        raise ValueError("Daraja OAuth response did not contain an access token.")
    return token


def _daraja_timestamp() -> str:
    return timezone.localtime().strftime("%Y%m%d%H%M%S")


def _daraja_password(timestamp: str) -> str:
    raw = f"{settings.MPESA_SHORTCODE}{settings.MPESA_PASSKEY}{timestamp}".encode()
    return base64.b64encode(raw).decode()


class MpesaStkPushView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payments"

    @extend_schema(
        request=inline_serializer(
            name="MpesaStkPushRequest",
            fields={
                "orderReference": serializers.CharField(),
                "phone": serializers.CharField(required=False),
            },
        ),
        responses=OpenApiTypes.OBJECT,
    )
    def post(self, request):
        reference = request.data.get("orderReference")
        if not reference:
            raise ValidationError({"orderReference": "An order reference is required."})
        order = get_object_or_404(Order, reference=reference, customer=request.user)
        if order.payment_method != Order.PaymentMethod.MPESA:
            raise ValidationError({"orderReference": "This order is not payable by M-Pesa."})
        if order.payment_status == Order.PaymentStatus.PAID:
            return Response({"detail": "This order is already paid."}, status=status.HTTP_409_CONFLICT)
        if not _daraja_credentials_configured():
            return Response(
                {"detail": "M-Pesa Daraja is not configured. Configure credentials, a public HTTPS callback URL, and a callback secret."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if order.status == Order.Status.CANCELLED:
            raise ValidationError({"orderReference": "A cancelled order cannot be paid."})
        phone = normalize_mpesa_phone(request.data.get("phone", order.customer_phone))
        payment = order.payments.filter(
            provider=Payment.Provider.MPESA,
            status__in=[Payment.Status.INITIATED, Payment.Status.PENDING],
        ).first()
        if payment and payment.checkout_request_id and payment.status == Payment.Status.PENDING:
            return Response(
                {
                    "paymentReference": payment.payment_reference,
                    "orderReference": order.reference,
                    "checkoutRequestId": payment.checkout_request_id,
                    "customerMessage": "A payment request is already in progress. Check your phone to complete it.",
                    "status": payment.status,
                },
                status=status.HTTP_202_ACCEPTED,
            )
        if payment is None:
            payment = Payment.objects.create(
                order=order,
                provider=Payment.Provider.MPESA,
                payment_reference=f"PAY-{order.reference}-{secrets.token_hex(3).upper()}",
                amount=order.total,
                phone_number=phone,
                status=Payment.Status.INITIATED,
            )
        timestamp = _daraja_timestamp()
        callback_parts = urlsplit(settings.MPESA_CALLBACK_URL)
        callback_query = [(key, value) for key, value in parse_qsl(callback_parts.query) if key != "token"]
        callback_query.append(("token", settings.MPESA_CALLBACK_SECRET))
        callback_url = urlunsplit(callback_parts._replace(query=urlencode(callback_query)))
        payload = {
            "BusinessShortCode": settings.MPESA_SHORTCODE,
            "Password": _daraja_password(timestamp),
            "Timestamp": timestamp,
            "TransactionType": "CustomerPayBillOnline",
            "Amount": int(order.total.quantize(Decimal("1"))),
            "PartyA": phone,
            "PartyB": settings.MPESA_SHORTCODE,
            "PhoneNumber": phone,
            "CallBackURL": callback_url,
            "AccountReference": order.reference[:12],
            "TransactionDesc": f"Order {order.reference}"[:20],
        }
        try:
            response = requests.post(
                f"{settings.MPESA_API_BASE_URL}/mpesa/stkpush/v1/processrequest",
                headers={"Authorization": f"Bearer {_daraja_access_token()}"},
                json=payload,
                timeout=(5, 25),
            )
            response.raise_for_status()
            result = response.json()
            if not isinstance(result, dict):
                raise ValueError("Daraja STK Push response was not a JSON object.")
        except (requests.RequestException, ValueError) as exc:
            logger.exception("Daraja STK Push request failed for order %s.", order.reference)
            payment.status = Payment.Status.FAILED
            payment.save(update_fields=["status"])
            return Response({"detail": "The M-Pesa request could not be completed. Please try again."}, status=status.HTTP_502_BAD_GATEWAY)
        checkout_request_id = result.get("CheckoutRequestID")
        if not result.get("ResponseCode") == "0" or not checkout_request_id:
            logger.warning(
                "Daraja rejected STK Push for order %s with response code %s.",
                order.reference,
                result.get("ResponseCode", "ERROR"),
            )
            payment.status = Payment.Status.FAILED
            payment.provider_response_code = str(result.get("ResponseCode", "ERROR"))[:24]
            payment.callback_payload = result
            payment.save(update_fields=["status", "provider_response_code", "callback_payload"])
            return Response(
                {"detail": "Safaricom could not accept the M-Pesa request. Check the phone number and try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        payment.checkout_request_id = checkout_request_id
        payment.merchant_request_id = result.get("MerchantRequestID", "")
        payment.status = Payment.Status.PENDING
        payment.save(update_fields=["checkout_request_id", "merchant_request_id", "status"])
        return Response(
            {
                "paymentReference": payment.payment_reference,
                "orderReference": order.reference,
                "checkoutRequestId": checkout_request_id,
                "customerMessage": result.get("CustomerMessage", "Check your phone to complete payment."),
                "status": payment.status,
            },
            status=status.HTTP_202_ACCEPTED,
        )


def _verify_daraja_transaction(payment: Payment, receipt: str) -> bool:
    if not payment.checkout_request_id:
        return False
    timestamp = _daraja_timestamp()
    payload = {
        "BusinessShortCode": settings.MPESA_SHORTCODE,
        "Password": _daraja_password(timestamp),
        "Timestamp": timestamp,
        "CheckoutRequestID": payment.checkout_request_id,
    }
    try:
        response = requests.post(
            f"{settings.MPESA_API_BASE_URL}/mpesa/stkpushquery/v1/query",
            headers={"Authorization": f"Bearer {_daraja_access_token()}"},
            json=payload,
            timeout=(5, 20),
        )
        response.raise_for_status()
        data = response.json()
        if not isinstance(data, dict):
            raise ValueError("Daraja STK query response was not a JSON object.")
    except (requests.RequestException, ValueError):
        logger.exception("Daraja transaction verification failed for payment %s.", payment.payment_reference)
        return False
    return (
        str(data.get("ResultCode")) == "0"
        and data.get("CheckoutRequestID") == payment.checkout_request_id
        and bool(receipt)
    )


class MpesaCallbackView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payments"

    @extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        expected_secret = settings.MPESA_CALLBACK_SECRET
        supplied_secret = request.query_params.get("token", "")
        if not expected_secret or not hmac.compare_digest(supplied_secret, expected_secret):
            return Response({"detail": "Invalid callback authentication."}, status=status.HTTP_403_FORBIDDEN)
        try:
            callback = request.data["Body"]["stkCallback"]
            checkout_id = callback["CheckoutRequestID"]
            result_code = int(callback["ResultCode"])
        except (KeyError, TypeError, ValueError):
            return Response({"detail": "Malformed M-Pesa callback."}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            payment = Payment.objects.select_for_update().filter(checkout_request_id=checkout_id).first()
            if payment is None:
                logger.warning("M-Pesa callback references unknown CheckoutRequestID %s.", checkout_id)
                return Response({"ResultCode": 0, "ResultDesc": "Callback acknowledged."})
            if payment.status in {Payment.Status.SUCCEEDED, Payment.Status.FAILED, Payment.Status.CANCELLED}:
                return Response({"ResultCode": 0, "ResultDesc": "Duplicate callback acknowledged."})
            payment.callback_payload = request.data
            payment.provider_response_code = str(result_code)[:24]
            if result_code != 0:
                payment.status = Payment.Status.FAILED
                payment.completed_at = timezone.now()
                payment.order.payment_status = Order.PaymentStatus.FAILED
                payment.order.save(update_fields=["payment_status", "updated_at"])
                payment.save(update_fields=["callback_payload", "provider_response_code", "status", "completed_at"])
                return Response({"ResultCode": 0, "ResultDesc": "Callback acknowledged."})
            metadata = callback.get("CallbackMetadata", {}).get("Item", [])
            fields = {item.get("Name"): item.get("Value") for item in metadata if isinstance(item, dict)}
            receipt = str(fields.get("MpesaReceiptNumber", ""))
            amount = fields.get("Amount")
            try:
                callback_amount = Decimal(str(amount))
            except (ArithmeticError, TypeError, ValueError):
                callback_amount = Decimal("-1")
            if callback_amount != payment.amount or not receipt or not _verify_daraja_transaction(payment, receipt):
                logger.error("M-Pesa callback failed verification for payment %s.", payment.payment_reference)
                payment.status = Payment.Status.FAILED
                payment.completed_at = timezone.now()
                payment.save(update_fields=["callback_payload", "provider_response_code", "status", "completed_at"])
                return Response({"ResultCode": 0, "ResultDesc": "Callback acknowledged."})
            payment.transaction_reference = receipt
            payment.status = Payment.Status.SUCCEEDED
            payment.completed_at = timezone.now()
            payment.save(update_fields=["callback_payload", "provider_response_code", "transaction_reference", "status", "completed_at"])
            payment.order.payment_status = Order.PaymentStatus.PAID
            payment.order.status = Order.Status.CONFIRMED
            payment.order.save(update_fields=["payment_status", "status", "updated_at"])
        return Response({"ResultCode": 0, "ResultDesc": "Callback acknowledged."})


class PaymentStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request, reference: str):
        order = get_object_or_404(Order, reference=reference, customer=request.user)
        return Response(
            {
                "orderReference": order.reference,
                "paymentStatus": order.payment_status,
                "payments": list(
                    order.payments.values(
                        "payment_reference", "provider", "transaction_reference", "amount", "status", "initiated_at", "completed_at"
                    )
                ),
            }
        )
