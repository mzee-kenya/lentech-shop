import base64
from decimal import Decimal
from unittest.mock import Mock, patch

import requests
from django.core import mail
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from catalog.models import Category, Product, Review
from commerce.models import Cart, CartItem, Order, Payment
from commerce.services import get_delivery_method
from sellers.models import SellerProfile


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class MarketplaceAPITests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user(
            email="shopper@example.test",
            password="customer-password-2026",
            full_name="Demo Shopper",
            phone_number="+254712345678",
        )
        self.category = Category.objects.create(name="Electronics", slug="electronics")
        self.product = Product.objects.create(
            name="Studio Wireless Headphones",
            slug="studio-headphones",
            description="Wireless headphones for everyday listening.",
            category=self.category,
            price=Decimal("7490.00"),
            previous_price=Decimal("9990.00"),
            stock=6,
            sku="DEMO-HEADPHONES-01",
            status=Product.Status.PUBLISHED,
            popularity=90,
        )

    def authenticate(self, user=None):
        self.client.force_authenticate(user=user or self.customer)

    def create_mpesa_order(self, reference="LT-TESTSTK"):
        return Order.objects.create(
            customer=self.customer,
            reference=reference,
            payment_method=Order.PaymentMethod.MPESA,
            delivery_method=get_delivery_method("standard"),
            customer_name=self.customer.full_name,
            customer_email=self.customer.email,
            customer_phone=self.customer.phone_number,
            delivery_address={"county": "Nairobi", "town": "Nairobi", "street": "Sample"},
            subtotal=Decimal("7490.00"),
            delivery_fee=Decimal("250.00"),
            total=Decimal("7740.00"),
            payment_status=Order.PaymentStatus.PENDING,
        )

    def test_registration_hashes_password_and_login_returns_jwt(self):
        response = self.client.post(
            "/api/v1/auth/register/",
            {
                "fullName": "New Shopper",
                "email": "new@example.test",
                "phone": "+254700111222",
                "password": "unusual-secure-password-381",
                "confirmPassword": "unusual-secure-password-381",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="new@example.test")
        self.assertNotEqual(user.password, "unusual-secure-password-381")
        self.assertTrue(user.check_password("unusual-secure-password-381"))
        login = self.client.post(
            "/api/v1/auth/token/",
            {"email": "new@example.test", "password": "unusual-secure-password-381"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        self.assertIn("access", login.data)
        self.assertEqual(login.data["user"]["role"], User.Role.CUSTOMER)

    def test_registration_rejects_mismatched_passwords(self):
        response = self.client.post(
            "/api/v1/auth/register/",
            {
                "fullName": "New Shopper",
                "email": "new@example.test",
                "phone": "",
                "password": "unusual-secure-password-381",
                "confirmPassword": "different-secure-password-381",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)
        self.assertFalse(User.objects.filter(email="new@example.test").exists())

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        FRONTEND_URL="https://shop.example.test",
    )
    def test_password_reset_email_targets_frontend_reset_page(self):
        response = self.client.post(
            "/api/v1/auth/password-reset/",
            {"email": self.customer.email},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("https://shop.example.test/reset-password?uid=", mail.outbox[0].body)
        self.assertIn("&amp;token=", mail.outbox[0].body)

    def test_profile_update_allows_optional_blank_phone(self):
        self.authenticate()
        response = self.client.patch("/api/v1/profile/", {"fullName": "Updated Shopper", "phone": ""}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.phone_number, "")
        self.assertEqual(self.customer.full_name, "Updated Shopper")

    def test_public_product_search_and_filters_match_frontend_fields(self):
        response = self.client.get(
            "/api/v1/products/",
            {
                "q": "headphones",
                "category": "Electronics",
                "discounted": "true",
                "minPrice": "7000",
                "maxPrice": "8000",
                "sort": "price-asc",
            },
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        product = response.data["results"][0]
        self.assertEqual(product["id"], "studio-headphones")
        self.assertEqual(product["category"], "Electronics")
        self.assertEqual(product["categoryLabel"], "Electronics")
        self.assertEqual(product["price"], "7490.00")
        self.assertIn("gallery", product)
        self.assertIn("specifications", product)

    def test_invalid_price_filter_is_a_structured_400(self):
        response = self.client.get("/api/v1/products/", {"minPrice": "not-money"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)
        self.assertIn("filters", response.data["error"]["fields"])

    def test_seller_pending_product_is_never_public(self):
        seller_user = User.objects.create_user(
            email="seller@example.test",
            password="seller-password-2026",
            full_name="Demo Seller",
            role=User.Role.SELLER,
        )
        seller = SellerProfile.objects.create(
            user=seller_user,
            business_name="Demo Store",
            contact_email=seller_user.email,
            contact_phone="+254712345678",
            approval_status=SellerProfile.ApprovalStatus.PENDING,
        )
        self.product.seller = seller
        self.product.save(update_fields=["seller"])
        response = self.client.get("/api/v1/products/")
        self.assertEqual(response.data["count"], 0)

    def test_cart_uses_database_price_and_checks_stock(self):
        self.authenticate()
        response = self.client.post(
            "/api/v1/cart/items/",
            {"productId": self.product.slug, "quantity": 2, "price": "1.00"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["items"][0]["product"]["price"], "7490.00")
        self.assertEqual(response.data["subtotal"], "14980.00")
        self.assertEqual(CartItem.objects.get().unit_price_snapshot, Decimal("7490.00"))
        too_many = self.client.post(
            "/api/v1/cart/items/",
            {"productId": self.product.slug, "quantity": 5},
            format="json",
        )
        self.assertEqual(too_many.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(CartItem.objects.get().quantity, 2)

    def test_checkout_recalculates_totals_reserves_stock_and_clears_cart(self):
        self.authenticate()
        cart = Cart.objects.create(customer=self.customer)
        CartItem.objects.create(
            cart=cart,
            product=self.product,
            quantity=2,
            unit_price_snapshot=Decimal("1.00"),
        )
        response = self.client.post(
            "/api/v1/orders/",
            {
                "fullName": "Demo Shopper",
                "email": "shopper@example.test",
                "phone": "+254712345678",
                "county": "Nairobi",
                "town": "Nairobi",
                "estate": "Kilimani",
                "street": "Sample Street",
                "instructions": "Call on arrival",
                "deliveryMethod": "express",
                "paymentMethod": "Cash on Delivery",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        order = Order.objects.get()
        self.assertEqual(order.subtotal, Decimal("14980.00"))
        self.assertEqual(order.delivery_fee, Decimal("500.00"))
        self.assertEqual(order.total, Decimal("15480.00"))
        self.assertEqual(order.items.get().unit_price, Decimal("7490.00"))
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock, 4)
        self.assertFalse(cart.items.exists())
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.full_name, "Demo Shopper")
        self.assertEqual(self.customer.phone_number, "+254712345678")
        saved_address = self.customer.delivery_addresses.get(is_default=True)
        self.assertEqual(saved_address.county, "Nairobi")
        self.assertEqual(saved_address.town, "Nairobi")
        self.assertEqual(saved_address.estate, "Kilimani")
        self.assertEqual(saved_address.street, "Sample Street")
        self.assertEqual(saved_address.instructions, "Call on arrival")
        self.assertEqual(self.client.get("/api/v1/profile/").data["fullName"], "Demo Shopper")
        addresses = self.client.get("/api/v1/addresses/").data["results"]
        self.assertEqual(addresses[0]["id"], saved_address.pk)

    def test_checkout_with_insufficient_stock_creates_no_order(self):
        self.authenticate()
        cart = Cart.objects.create(customer=self.customer)
        CartItem.objects.create(cart=cart, product=self.product, quantity=7, unit_price_snapshot=self.product.price)
        response = self.client.post(
            "/api/v1/orders/",
            {
                "fullName": "Demo Shopper",
                "email": "shopper@example.test",
                "phone": "+254712345678",
                "county": "Nairobi",
                "town": "Nairobi",
                "estate": "Kilimani",
                "street": "Sample Street",
                "deliveryMethod": "standard",
                "paymentMethod": "Cash on Delivery",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Order.objects.exists())
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock, 6)
        self.assertEqual(cart.items.count(), 1)

    def test_customer_can_cancel_eligible_order_and_stock_is_restored(self):
        self.authenticate()
        cart = Cart.objects.create(customer=self.customer)
        CartItem.objects.create(cart=cart, product=self.product, quantity=2, unit_price_snapshot=self.product.price)
        checkout = self.client.post(
            "/api/v1/orders/",
            {
                "fullName": "Demo Shopper",
                "email": "shopper@example.test",
                "phone": "+254712345678",
                "county": "Nairobi",
                "town": "Nairobi",
                "street": "Sample Street",
                "deliveryMethod": "standard",
                "paymentMethod": "Cash on Delivery",
            },
            format="json",
        )
        reference = checkout.data["reference"]
        response = self.client.post(f"/api/v1/orders/{reference}/cancel/", {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(response.data["status"], Order.Status.CANCELLED)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock, 6)

    def test_customers_cannot_read_other_customer_order(self):
        self.authenticate()
        cart = Cart.objects.create(customer=self.customer)
        CartItem.objects.create(cart=cart, product=self.product, quantity=1, unit_price_snapshot=self.product.price)
        order_response = self.client.post(
            "/api/v1/orders/",
            {
                "fullName": "Demo Shopper",
                "email": "shopper@example.test",
                "phone": "+254712345678",
                "county": "Nairobi",
                "town": "Nairobi",
                "street": "Sample Street",
                "deliveryMethod": "standard",
                "paymentMethod": "Cash on Delivery",
            },
            format="json",
        )
        stranger = User.objects.create_user(
            email="stranger@example.test",
            password="stranger-password-2026",
            full_name="Stranger",
        )
        self.client.force_authenticate(user=stranger)
        response = self.client.get(f"/api/v1/orders/{order_response.data['reference']}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_customer_cannot_access_administration_endpoints(self):
        self.authenticate()
        response = self.client.get("/api/v1/admin/dashboard/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("error", response.data)

    def test_seller_product_access_is_scoped_to_own_products(self):
        seller_user = User.objects.create_user(
            email="seller@example.test",
            password="seller-password-2026",
            full_name="Demo Seller",
            role=User.Role.SELLER,
        )
        seller = SellerProfile.objects.create(
            user=seller_user,
            business_name="Demo Store",
            contact_email=seller_user.email,
            contact_phone="+254712345678",
            approval_status=SellerProfile.ApprovalStatus.APPROVED,
        )
        self.product.seller = seller
        self.product.save(update_fields=["seller"])
        other_user = User.objects.create_user(
            email="other@example.test",
            password="other-password-2026",
            full_name="Other Seller",
            role=User.Role.SELLER,
        )
        SellerProfile.objects.create(
            user=other_user,
            business_name="Other Store",
            contact_email=other_user.email,
            contact_phone="+254700111222",
            approval_status=SellerProfile.ApprovalStatus.APPROVED,
        )
        self.client.force_authenticate(user=other_user)
        response = self.client.get(f"/api/v1/seller/products/{self.product.slug}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_mpesa_callback_requires_secret_and_marks_matching_payment_paid(self):
        order = Order.objects.create(
            customer=self.customer,
            reference="LT-TESTPAY",
            payment_method=Order.PaymentMethod.MPESA,
            delivery_method=get_delivery_method("standard"),
            customer_name=self.customer.full_name,
            customer_email=self.customer.email,
            customer_phone=self.customer.phone_number,
            delivery_address={"county": "Nairobi", "town": "Nairobi", "street": "Sample"},
            subtotal=Decimal("7490.00"),
            delivery_fee=Decimal("250.00"),
            total=Decimal("7740.00"),
            payment_status=Order.PaymentStatus.PENDING,
        )
        payment = Payment.objects.create(
            order=order,
            provider=Payment.Provider.MPESA,
            payment_reference="PAY-LT-TESTPAY",
            checkout_request_id="ws_CO_TEST_001",
            amount=order.total,
            status=Payment.Status.PENDING,
        )
        body = {
            "Body": {
                "stkCallback": {
                    "CheckoutRequestID": payment.checkout_request_id,
                    "ResultCode": 0,
                    "CallbackMetadata": {
                        "Item": [
                            {"Name": "Amount", "Value": 7740},
                            {"Name": "MpesaReceiptNumber", "Value": "QWE12345"},
                        ]
                    },
                }
            }
        }
        with override_settings(MPESA_CALLBACK_SECRET="known-test-secret"):
            unauthenticated = self.client.post("/api/v1/payments/mpesa/callback/", body, format="json")
            self.assertEqual(unauthenticated.status_code, status.HTTP_403_FORBIDDEN)
            with patch("commerce.views.requests.post") as daraja_query:
                response = self.client.post(
                    "/api/v1/payments/mpesa/callback/?token=known-test-secret",
                    body,
                    format="json",
                )
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                daraja_query.assert_not_called()
            order.refresh_from_db()
            payment.refresh_from_db()
            self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
            self.assertEqual(order.status, Order.Status.CONFIRMED)
            self.assertEqual(payment.transaction_reference, "QWE12345")
            self.authenticate()
            status_response = self.client.get(f"/api/v1/orders/{order.reference}/payment/")
            self.assertEqual(status_response.data["paymentStatus"], Order.PaymentStatus.PAID)
            duplicate = self.client.post(
                "/api/v1/payments/mpesa/callback/?token=known-test-secret",
                body,
                format="json",
            )
            self.assertEqual(duplicate.status_code, status.HTTP_200_OK)

    def test_mpesa_callback_rejects_mismatched_amount_without_marking_order_paid(self):
        order = self.create_mpesa_order("LT-TESTAMOUNT")
        payment = Payment.objects.create(
            order=order,
            provider=Payment.Provider.MPESA,
            payment_reference="PAY-LT-TESTAMOUNT",
            checkout_request_id="ws_CO_TEST_AMOUNT",
            amount=order.total,
            status=Payment.Status.PENDING,
        )
        body = {
            "Body": {
                "stkCallback": {
                    "CheckoutRequestID": payment.checkout_request_id,
                    "ResultCode": 0,
                    "CallbackMetadata": {
                        "Item": [
                            {"Name": "Amount", "Value": 1},
                            {"Name": "MpesaReceiptNumber", "Value": "QWE12345"},
                        ]
                    },
                }
            }
        }
        with override_settings(MPESA_CALLBACK_SECRET="known-test-secret"):
            response = self.client.post(
                "/api/v1/payments/mpesa/callback/?token=known-test-secret",
                body,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        payment.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.FAILED)
        self.assertEqual(payment.status, Payment.Status.FAILED)

    @override_settings(MPESA_CONSUMER_KEY="", MPESA_CONSUMER_SECRET="", MPESA_CALLBACK_URL="")
    def test_stk_push_reports_unconfigured_credentials_without_faking_payment(self):
        order = Order.objects.create(
            customer=self.customer,
            reference="LT-TESTUNSET",
            payment_method=Order.PaymentMethod.MPESA,
            delivery_method=get_delivery_method("standard"),
            customer_name=self.customer.full_name,
            customer_email=self.customer.email,
            customer_phone=self.customer.phone_number,
            delivery_address={"county": "Nairobi", "town": "Nairobi", "street": "Sample"},
            subtotal=Decimal("7490.00"),
            delivery_fee=Decimal("250.00"),
            total=Decimal("7740.00"),
            payment_status=Order.PaymentStatus.PENDING,
        )
        self.authenticate()
        with self.assertLogs("payments", level="ERROR") as captured:
            response = self.client.post(
                "/api/v1/payments/mpesa/stk-push/",
                {"orderReference": order.reference},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertIn("MPESA_CONSUMER_KEY", "\n".join(captured.output))
        self.assertIn("MPESA_CALLBACK_URL", "\n".join(captured.output))
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)

    @override_settings(
        MPESA_ENVIRONMENT="sandbox",
        MPESA_API_BASE_URL="https://sandbox.safaricom.co.ke",
        MPESA_CONSUMER_KEY="sandbox-consumer-key",
        MPESA_CONSUMER_SECRET="sandbox-consumer-secret",
        MPESA_SHORTCODE="174379",
        MPESA_PASSKEY="sandbox-passkey",
        MPESA_CALLBACK_URL="https://api.example.test/api/v1/payments/mpesa/callback/?source=daraja",
        MPESA_CALLBACK_SECRET="known-test-callback-secret",
    )
    def test_stk_push_uses_sandbox_payload_and_stores_pending_payment(self):
        order = self.create_mpesa_order()
        self.authenticate()
        response_data = {
            "ResponseCode": "0",
            "CheckoutRequestID": "ws_CO_TEST_001",
            "MerchantRequestID": "29115-34620561-1",
            "CustomerMessage": "Success. Request accepted for processing",
        }
        oauth_response = Mock()
        oauth_response.json.return_value = {"access_token": "sandbox-access-token"}
        daraja_response = Mock()
        daraja_response.json.return_value = response_data
        with (
            patch("commerce.views._daraja_timestamp", return_value="20261106121830"),
            patch("commerce.views.requests.get", return_value=oauth_response) as oauth_request,
            patch("commerce.views.requests.post", return_value=daraja_response) as daraja_post,
        ):
            response = self.client.post(
                "/api/v1/payments/mpesa/stk-push/",
                {"orderReference": order.reference, "phone": "+254712345678"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_202_ACCEPTED, response.data)
        self.assertEqual(response.data["checkoutRequestId"], "ws_CO_TEST_001")
        self.assertEqual(
            oauth_request.call_args.args[0],
            "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
        )
        self.assertEqual(oauth_request.call_args.kwargs["auth"], ("sandbox-consumer-key", "sandbox-consumer-secret"))
        self.assertEqual(daraja_post.call_args.kwargs["headers"]["Authorization"], "Bearer sandbox-access-token")
        payload = daraja_post.call_args.kwargs["json"]
        self.assertEqual(daraja_post.call_args.args[0], "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest")
        self.assertEqual(payload["Amount"], 7740)
        expected_password = base64.b64encode(b"174379sandbox-passkey20261106121830").decode()
        self.assertEqual(payload["Password"], expected_password)
        self.assertEqual(payload["Timestamp"], "20261106121830")
        self.assertEqual(payload["PartyA"], "254712345678")
        self.assertEqual(payload["PhoneNumber"], "254712345678")
        self.assertEqual(payload["TransactionType"], "CustomerPayBillOnline")
        self.assertIn("source=daraja", payload["CallBackURL"])
        self.assertIn("token=known-test-callback-secret", payload["CallBackURL"])
        payment = Payment.objects.get(order=order, provider=Payment.Provider.MPESA)
        self.assertEqual(payment.checkout_request_id, "ws_CO_TEST_001")
        self.assertEqual(payment.status, Payment.Status.PENDING)

    @override_settings(
        MPESA_CONSUMER_KEY="sandbox-consumer-key",
        MPESA_CONSUMER_SECRET="sandbox-consumer-secret",
        MPESA_SHORTCODE="174379",
        MPESA_PASSKEY="sandbox-passkey",
        MPESA_CALLBACK_URL="https://api.example.test/api/v1/payments/mpesa/callback/",
        MPESA_CALLBACK_SECRET="known-test-callback-secret",
    )
    def test_stk_push_does_not_issue_duplicate_prompt_while_pending(self):
        order = self.create_mpesa_order("LT-TESTDUPSTK")
        payment = Payment.objects.create(
            order=order,
            provider=Payment.Provider.MPESA,
            payment_reference=f"PAY-{order.reference}",
            checkout_request_id="ws_CO_TEST_EXISTING",
            amount=order.total,
            phone_number=order.customer_phone,
            status=Payment.Status.PENDING,
        )
        self.authenticate()
        with patch("commerce.views.requests.post") as daraja_post:
            response = self.client.post(
                "/api/v1/payments/mpesa/stk-push/",
                {"orderReference": order.reference},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_202_ACCEPTED)
        self.assertEqual(response.data["checkoutRequestId"], payment.checkout_request_id)
        daraja_post.assert_not_called()
        self.assertEqual(Payment.objects.filter(order=order).count(), 1)

    @override_settings(
        MPESA_CONSUMER_KEY="sandbox-consumer-key",
        MPESA_CONSUMER_SECRET="sandbox-consumer-secret",
        MPESA_SHORTCODE="174379",
        MPESA_PASSKEY="sandbox-passkey",
        MPESA_CALLBACK_URL="https://api.example.test/api/v1/payments/mpesa/callback/",
        MPESA_CALLBACK_SECRET="known-test-callback-secret",
    )
    def test_stk_push_oauth_failure_returns_gateway_error_without_marking_paid(self):
        order = self.create_mpesa_order("LT-TESTOAUTH")
        self.authenticate()
        with patch("commerce.views._daraja_access_token", side_effect=requests.RequestException("sandbox unavailable")):
            response = self.client.post(
                "/api/v1/payments/mpesa/stk-push/",
                {"orderReference": order.reference},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_502_BAD_GATEWAY)
        payment = Payment.objects.get(order=order, provider=Payment.Provider.MPESA)
        order.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.FAILED)
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)


    def test_review_rating_constraint_and_duplicate_review(self):
        self.authenticate()
        response = self.client.post(
            f"/api/v1/products/{self.product.slug}/reviews/create/",
            {"rating": 6, "review_text": "Invalid rating."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        Review.objects.create(customer=self.customer, product=self.product, rating=5, is_approved=True)
        duplicate = self.client.post(
            f"/api/v1/products/{self.product.slug}/reviews/create/",
            {"rating": 4, "review_text": "Another review."},
            format="json",
        )
        self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class AnonymousAccessTests(APITestCase):
    def test_customer_private_endpoints_require_authentication(self):
        for path in ["/api/v1/cart/", "/api/v1/wishlist/", "/api/v1/orders/"]:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
