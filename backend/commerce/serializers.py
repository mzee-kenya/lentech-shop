from django.db import transaction
from rest_framework import serializers

from catalog.models import Product
from catalog.serializers import ProductSerializer

from .models import Cart, CartItem, DeliveryMethod, Order, OrderItem, Wishlist, WishlistItem
from .services import create_order_from_cart


class CartItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = ["product", "quantity", "line_total"]

    def get_line_total(self, obj: CartItem) -> str:
        return str(obj.product.price * obj.quantity)


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    cartCount = serializers.SerializerMethodField()
    subtotal = serializers.SerializerMethodField()
    deliveryFee = serializers.SerializerMethodField()
    total = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ["items", "cartCount", "subtotal", "deliveryFee", "total", "updated_at"]

    def get_cartCount(self, obj: Cart) -> int:
        return sum(item.quantity for item in obj.items.all())

    def get_subtotal(self, obj: Cart) -> str:
        return str(sum((item.product.price * item.quantity for item in obj.items.select_related("product")), start=0))

    def get_deliveryFee(self, obj: Cart) -> str:
        from .services import get_delivery_method

        method = get_delivery_method(DeliveryMethod.Code.STANDARD)
        return str(method.fee)

    def get_total(self, obj: Cart) -> str:
        from decimal import Decimal

        return str(Decimal(self.get_subtotal(obj)) + Decimal(self.get_deliveryFee(obj)))


class CartAddSerializer(serializers.Serializer):
    productId = serializers.SlugField()
    quantity = serializers.IntegerField(min_value=1, max_value=100)

    def validate_productId(self, value: str) -> str:
        try:
            product = Product.objects.select_related("seller").get(
                slug=value,
                status=Product.Status.PUBLISHED,
            )
        except Product.DoesNotExist as exc:
            raise serializers.ValidationError("This product is not available.") from exc
        if product.seller_id and product.seller.approval_status != "approved":
            raise serializers.ValidationError("This product is not available.")
        self.context["product"] = product
        return value

    @transaction.atomic
    def create(self, validated_data: dict) -> CartItem:
        product = Product.objects.select_for_update().get(pk=self.context["product"].pk)
        if (
            product.status != Product.Status.PUBLISHED
            or (product.seller_id and product.seller.approval_status != "approved")
            or product.stock < validated_data["quantity"]
        ):
            raise serializers.ValidationError({"quantity": "The requested quantity is no longer available."})
        cart, _ = Cart.objects.get_or_create(customer=self.context["request"].user)
        item = CartItem.objects.select_for_update().filter(cart=cart, product=product).first()
        target_quantity = validated_data["quantity"] + (item.quantity if item else 0)
        if target_quantity > product.stock:
            raise serializers.ValidationError({"quantity": "The requested quantity exceeds available stock."})
        if item:
            item.quantity = target_quantity
            item.unit_price_snapshot = product.price
            item.save(update_fields=["quantity", "unit_price_snapshot"])
        else:
            item = CartItem.objects.create(
                cart=cart,
                product=product,
                quantity=target_quantity,
                unit_price_snapshot=product.price,
            )
        return item


class CartQuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=100)

    def validate(self, attrs: dict) -> dict:
        item: CartItem = self.context["item"]
        if attrs["quantity"] > item.product.stock:
            raise serializers.ValidationError({"quantity": "The requested quantity exceeds available stock."})
        return attrs


class WishlistItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)

    class Meta:
        model = WishlistItem
        fields = ["product", "created_at"]


class WishlistAddSerializer(serializers.Serializer):
    productId = serializers.SlugField()

    def validate_productId(self, value: str) -> str:
        try:
            product = Product.objects.get(slug=value, status=Product.Status.PUBLISHED)
        except Product.DoesNotExist as exc:
            raise serializers.ValidationError("This product is not available.") from exc
        self.context["product"] = product
        return value


class OrderItemSerializer(serializers.ModelSerializer):
    productId = serializers.CharField(source="product_slug", read_only=True)
    name = serializers.CharField(source="product_name", read_only=True)
    image = serializers.CharField(source="product_image", read_only=True)

    class Meta:
        model = OrderItem
        fields = ["productId", "name", "image", "quantity", "unit_price", "line_total", "category_label"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    fullName = serializers.CharField(source="customer_name", read_only=True)
    email = serializers.EmailField(source="customer_email", read_only=True)
    phone = serializers.CharField(source="customer_phone", read_only=True)
    deliveryMethod = serializers.CharField(source="delivery_method.code", read_only=True)
    paymentMethod = serializers.CharField(source="get_payment_method_display", read_only=True)

    class Meta:
        model = Order
        fields = [
            "reference", "status", "payment_status", "paymentMethod", "deliveryMethod",
            "fullName", "email", "phone", "delivery_address", "delivery_instructions",
            "items", "subtotal", "delivery_fee", "total", "created_at", "updated_at",
        ]
        read_only_fields = fields


class CheckoutSerializer(serializers.Serializer):
    fullName = serializers.CharField(max_length=180)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=24)
    county = serializers.CharField(max_length=100)
    town = serializers.CharField(max_length=100)
    estate = serializers.CharField(max_length=120, required=False, allow_blank=True)
    street = serializers.CharField(max_length=200)
    instructions = serializers.CharField(max_length=500, required=False, allow_blank=True)
    deliveryMethod = serializers.ChoiceField(choices=DeliveryMethod.Code.choices)
    paymentMethod = serializers.ChoiceField(
        choices=[("M-Pesa", "M-Pesa"), ("Cash on Delivery", "Cash on Delivery"), ("mpesa", "M-Pesa"), ("cash_on_delivery", "Cash on Delivery")],
    )

    def validate_phone(self, value: str) -> str:
        digits = "".join(character for character in value if character.isdigit())
        if not 9 <= len(digits) <= 12:
            raise serializers.ValidationError("Enter a valid Kenyan phone number.")
        return value.strip()

    def create(self, validated_data: dict) -> Order:
        payment_label = validated_data.pop("paymentMethod")
        validated_data["payment_method"] = (
            Order.PaymentMethod.MPESA if payment_label in {"M-Pesa", "mpesa"}
            else Order.PaymentMethod.CASH_ON_DELIVERY
        )
        return create_order_from_cart(self.context["request"].user, validated_data)


class DeliveryMethodSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryMethod
        fields = ["code", "label", "description", "fee", "estimated_min_days", "estimated_max_days"]
        read_only_fields = fields
