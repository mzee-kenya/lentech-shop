from django.urls import path

from .views import (
    SellerApplicationView,
    SellerMetricsView,
    SellerOrderStatusView,
    SellerOrdersView,
    SellerProductDetailView,
    SellerProductListCreateView,
    SellerProfileView,
)

urlpatterns = [
    path("seller/application/", SellerApplicationView.as_view(), name="seller-application"),
    path("seller/profile/", SellerProfileView.as_view(), name="seller-profile"),
    path("seller/products/", SellerProductListCreateView.as_view(), name="seller-products"),
    path("seller/products/<slug:slug>/", SellerProductDetailView.as_view(), name="seller-product-detail"),
    path("seller/orders/", SellerOrdersView.as_view(), name="seller-orders"),
    path("seller/orders/<str:reference>/status/", SellerOrderStatusView.as_view(), name="seller-order-status"),
    path("seller/metrics/", SellerMetricsView.as_view(), name="seller-metrics"),
]
