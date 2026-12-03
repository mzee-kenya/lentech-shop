from django.contrib import admin

from .models import Cart, CartItem, DeliveryMethod, Order, OrderItem, Payment, Wishlist, WishlistItem


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ["customer", "updated_at"]
    inlines = [CartItemInline]


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ["product", "product_slug", "product_name", "quantity", "unit_price", "line_total"]


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["reference", "customer", "status", "payment_status", "total", "created_at"]
    list_filter = ["status", "payment_status", "payment_method"]
    search_fields = ["reference", "customer_email", "customer_phone"]
    readonly_fields = ["reference", "subtotal", "delivery_fee", "total", "created_at", "updated_at"]
    inlines = [OrderItemInline]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["payment_reference", "order", "provider", "amount", "status", "initiated_at"]
    list_filter = ["provider", "status"]
    search_fields = ["payment_reference", "transaction_reference", "order__reference"]
    readonly_fields = ["callback_payload", "transaction_reference", "amount", "order"]


admin.site.register([Wishlist, WishlistItem, DeliveryMethod])
