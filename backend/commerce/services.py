from __future__ import annotations

import secrets
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from rest_framework.exceptions import ValidationError

from accounts.models import DeliveryAddress
from catalog.models import Product
from sellers.models import SellerProfile

from .models import Cart, DeliveryMethod, Order, OrderItem, Payment


def get_delivery_method(code: str) -> DeliveryMethod:
    fee = (
        getattr(settings, "EXPRESS_DELIVERY_FEE", "500.00")
        if code == DeliveryMethod.Code.EXPRESS
        else getattr(settings, "STANDARD_DELIVERY_FEE", "250.00")
    )
    labels = {
        DeliveryMethod.Code.STANDARD: ("Standard delivery", "Usually 2–5 business days", 2, 5),
        DeliveryMethod.Code.EXPRESS: ("Express delivery", "Usually 1–2 business days", 1, 2),
    }
    label, description, minimum_days, maximum_days = labels[code]
    method, _ = DeliveryMethod.objects.get_or_create(
        code=code,
        defaults={
            "label": label,
            "description": description,
            "fee": Decimal(fee),
            "estimated_min_days": minimum_days,
            "estimated_max_days": maximum_days,
        },
    )
    return method


@transaction.atomic
def create_order_from_cart(customer, checkout_data: dict) -> Order:
    try:
        cart = Cart.objects.select_for_update().get(customer=customer)
    except Cart.DoesNotExist as exc:
        raise ValidationError({"cart": "Your cart is empty."}) from exc

    cart_items = list(cart.items.select_related("product", "product__category", "product__seller").all())
    if not cart_items:
        raise ValidationError({"cart": "Your cart is empty."})

    product_ids = [item.product_id for item in cart_items]
    locked_products = {
        product.pk: product
        for product in Product.objects.select_for_update()
        .select_related("category")
        .filter(pk__in=product_ids)
    }
    subtotal = Decimal("0.00")
    lines: list[tuple[object, Product]] = []
    for item in cart_items:
        product = locked_products.get(item.product_id)
        if (
            product is None
            or product.status != Product.Status.PUBLISHED
            or (product.seller_id and product.seller.approval_status != SellerProfile.ApprovalStatus.APPROVED)
        ):
            raise ValidationError({"cart": f"{item.product.name} is no longer available."})
        if item.quantity > product.stock:
            raise ValidationError({"cart": f"Only {product.stock} units of {product.name} are available."})
        subtotal += product.price * item.quantity
        lines.append((item, product))

    delivery_method = get_delivery_method(checkout_data["deliveryMethod"])
    total = subtotal + delivery_method.fee
    if (
        checkout_data["payment_method"] == Order.PaymentMethod.MPESA
        and total != total.quantize(Decimal("1"))
    ):
        raise ValidationError({"paymentMethod": "M-Pesa Daraja checkout requires a whole-KES order total."})
    order = Order.objects.create(
        customer=customer,
        reference=f"LT-{secrets.token_hex(5).upper()}",
        delivery_method=delivery_method,
        customer_name=checkout_data["fullName"].strip(),
        customer_email=checkout_data["email"].strip().lower(),
        customer_phone=checkout_data["phone"],
        delivery_address={
            key: checkout_data.get(key, "")
            for key in ("county", "town", "estate", "street")
        },
        delivery_instructions=checkout_data.get("instructions", ""),
        payment_method=checkout_data["payment_method"],
        subtotal=subtotal,
        delivery_fee=delivery_method.fee,
        total=total,
    )

    customer.full_name = checkout_data["fullName"].strip()
    customer.phone_number = checkout_data["phone"].strip()
    customer.save(update_fields=["full_name", "phone_number"])

    address = customer.delivery_addresses.filter(is_default=True).first()
    if address is None:
        address = DeliveryAddress(user=customer, label="Home", is_default=True)
    address.county = checkout_data["county"].strip()
    address.town = checkout_data["town"].strip()
    address.estate = checkout_data.get("estate", "").strip()
    address.street = checkout_data["street"].strip()
    address.instructions = checkout_data.get("instructions", "").strip()
    address.is_default = True
    address.save()

    for item, product in lines:
        OrderItem.objects.create(
            order=order,
            product=product,
            product_slug=product.slug,
            product_name=product.name,
            product_image=product.image.url if product.image else "",
            category_label=product.category_label,
            quantity=item.quantity,
            unit_price=product.price,
            line_total=product.price * item.quantity,
        )
        product.stock -= item.quantity
        product.save(update_fields=["stock", "updated_at"])

    if order.payment_method == Order.PaymentMethod.MPESA:
        order.payment_status = Order.PaymentStatus.PENDING
        order.save(update_fields=["payment_status", "updated_at"])
        Payment.objects.create(
            order=order,
            provider=Payment.Provider.MPESA,
            payment_reference=f"PAY-{order.reference}",
            amount=order.total,
            phone_number=order.customer_phone,
            status=Payment.Status.PENDING,
        )
    else:
        Payment.objects.create(
            order=order,
            provider=Payment.Provider.CASH_ON_DELIVERY,
            payment_reference=f"PAY-{order.reference}",
            amount=order.total,
            status=Payment.Status.PENDING,
        )

    cart.items.all().delete()
    return order


def release_order_stock(order: Order) -> None:
    for item in order.items.select_related("product").all():
        product = Product.objects.select_for_update().get(pk=item.product_id)
        product.stock += item.quantity
        product.save(update_fields=["stock", "updated_at"])


def normalize_mpesa_phone(value: str) -> str:
    digits = "".join(character for character in value if character.isdigit())
    if digits.startswith("0") and len(digits) == 10:
        digits = "254" + digits[1:]
    elif digits.startswith("7") or digits.startswith("1"):
        digits = "254" + digits
    if len(digits) != 12 or not digits.startswith("254"):
        raise ValidationError({"phone": "Enter a valid Kenyan mobile number, for example +254712345678."})
    return digits
