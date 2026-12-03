from django.urls import path

from .views import (
    AdminContactMessagesView,
    AdminCustomerListView,
    AdminCustomerStatusView,
    AdminDashboardView,
    AdminNewsletterListView,
    AdminProductListView,
    AdminProductModerationView,
    AdminReviewModerationView,
    AdminSellerApprovalView,
    AdminSellerListView,
    ContactMessageCreateView,
    NewsletterSubscribeView,
    NewsletterUnsubscribeView,
)

urlpatterns = [
    path("contact/", ContactMessageCreateView.as_view(), name="contact"),
    path("newsletter/", NewsletterSubscribeView.as_view(), name="newsletter-subscribe"),
    path("newsletter/unsubscribe/", NewsletterUnsubscribeView.as_view(), name="newsletter-unsubscribe"),
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("admin/customers/", AdminCustomerListView.as_view(), name="admin-customers"),
    path("admin/customers/<int:pk>/", AdminCustomerStatusView.as_view(), name="admin-customer-status"),
    path("admin/sellers/", AdminSellerListView.as_view(), name="admin-sellers"),
    path("admin/sellers/<int:pk>/approval/", AdminSellerApprovalView.as_view(), name="admin-seller-approval"),
    path("admin/products/", AdminProductListView.as_view(), name="admin-products"),
    path("admin/products/<slug:slug>/moderation/", AdminProductModerationView.as_view(), name="admin-product-moderation"),
    path("admin/reviews/<int:pk>/moderation/", AdminReviewModerationView.as_view(), name="admin-review-moderation"),
    path("admin/contact-messages/", AdminContactMessagesView.as_view(), name="admin-contact-messages"),
    path("admin/newsletter/", AdminNewsletterListView.as_view(), name="admin-newsletter"),
]
