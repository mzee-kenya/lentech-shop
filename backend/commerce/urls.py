from django.urls import path

from .views import (
    AdminOrderStatusView,
    AdminOrderViewSet,
    CancelOrderView,
    CartClearView,
    CartItemDetailView,
    CartItemListCreateView,
    CartView,
    DeliveryMethodsView,
    MpesaCallbackView,
    MpesaStkPushView,
    OrderDetailView,
    OrderListCreateView,
    PaymentStatusView,
    WishlistItemView,
    WishlistView,
)

urlpatterns = [
    path("cart/", CartView.as_view(), name="cart"),
    path("cart/items/", CartItemListCreateView.as_view(), name="cart-items"),
    path("cart/items/<slug:product_slug>/", CartItemDetailView.as_view(), name="cart-item-detail"),
    path("cart/clear/", CartClearView.as_view(), name="cart-clear"),
    path("wishlist/", WishlistView.as_view(), name="wishlist"),
    path("wishlist/items/<slug:product_slug>/", WishlistItemView.as_view(), name="wishlist-item"),
    path("shipping/methods/", DeliveryMethodsView.as_view(), name="delivery-methods"),
    path("orders/", OrderListCreateView.as_view(), name="orders"),
    path("orders/<str:reference>/", OrderDetailView.as_view(), name="order-detail"),
    path("orders/<str:reference>/cancel/", CancelOrderView.as_view(), name="order-cancel"),
    path("orders/<str:reference>/payment/", PaymentStatusView.as_view(), name="payment-status"),
    path("payments/mpesa/stk-push/", MpesaStkPushView.as_view(), name="mpesa-stk-push"),
    path("payments/mpesa/callback/", MpesaCallbackView.as_view(), name="mpesa-callback"),
    path("admin/orders/", AdminOrderViewSet.as_view(), name="admin-orders"),
    path("admin/orders/<str:reference>/status/", AdminOrderStatusView.as_view(), name="admin-order-status"),
]
