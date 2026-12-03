from django.contrib import admin

from .models import SellerProfile


@admin.register(SellerProfile)
class SellerProfileAdmin(admin.ModelAdmin):
    list_display = ["business_name", "user", "approval_status", "registration_date"]
    list_filter = ["approval_status"]
    search_fields = ["business_name", "user__email", "contact_email"]
    actions = ["approve_sellers"]

    @admin.action(description="Approve selected sellers")
    def approve_sellers(self, request, queryset):
        queryset.update(approval_status=SellerProfile.ApprovalStatus.APPROVED)
