from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsPlatformAdmin(BasePermission):
    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (user.is_superuser or (user.is_staff and user.role == "admin"))
        )


class IsApprovedSeller(BasePermission):
    message = "An approved seller account is required."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.role == "seller"
            and hasattr(user, "seller_profile")
            and user.seller_profile.approval_status == "approved"
        )


class IsSellerOrAdmin(BasePermission):
    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and (IsPlatformAdmin().has_permission(request, view) or IsApprovedSeller().has_permission(request, view))
        )

    def has_object_permission(self, request, view, obj) -> bool:
        if IsPlatformAdmin().has_permission(request, view):
            return True
        seller = getattr(obj, "seller", None)
        return bool(seller and seller.user_id == request.user.id)


class IsOwnerOrAdmin(BasePermission):
    def has_object_permission(self, request, view, obj) -> bool:
        if IsPlatformAdmin().has_permission(request, view):
            return True
        owner_id = getattr(obj, "user_id", getattr(obj, "customer_id", None))
        return owner_id == request.user.id


class PublicReadSellerWrite(BasePermission):
    def has_permission(self, request, view) -> bool:
        if request.method in SAFE_METHODS:
            return True
        return IsSellerOrAdmin().has_permission(request, view)

    def has_object_permission(self, request, view, obj) -> bool:
        if request.method in SAFE_METHODS:
            return True
        return IsSellerOrAdmin().has_object_permission(request, view, obj)
