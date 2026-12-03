from decimal import Decimal, InvalidOperation

from django.db.models import Avg, Count, F, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.permissions import IsPlatformAdmin, PublicReadSellerWrite

from .models import Category, Product, Review
from .serializers import CategorySerializer, ProductManageSerializer, ProductSerializer, ReviewSerializer


def published_products():
    return Product.objects.filter(status=Product.Status.PUBLISHED).filter(
        Q(seller__isnull=True) | Q(seller__approval_status="approved")
    )


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    queryset = Category.objects.all()

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [permissions.AllowAny()]
        return [IsPlatformAdmin()]

    def get_queryset(self):
        queryset = Category.objects.all()
        if not (self.request.user.is_authenticated and IsPlatformAdmin().has_permission(self.request, self)):
            queryset = queryset.filter(is_active=True)
        return queryset


class ProductViewSet(viewsets.ModelViewSet):
    lookup_field = "slug"
    lookup_url_kwarg = "slug"
    permission_classes = [PublicReadSellerWrite]

    def get_queryset(self):
        public_actions = {"list", "retrieve", "featured", "new_arrivals", "best_sellers", "reviews", "related"}
        queryset = published_products() if self.action in public_actions else Product.objects.all()
        queryset = queryset.select_related("category", "seller", "seller__user").prefetch_related("images")
        queryset = queryset.annotate(
            average_rating=Avg("reviews__rating", filter=Q(reviews__is_approved=True)),
            approved_review_count=Count("reviews", filter=Q(reviews__is_approved=True), distinct=True),
        )
        if self.action != "list":
            return queryset

        params = self.request.query_params
        query = params.get("q", params.get("search", "")).strip()
        if query:
            queryset = queryset.filter(
                Q(name__icontains=query)
                | Q(description__icontains=query)
                | Q(category__name__icontains=query)
                | Q(category__display_label__icontains=query)
            )
        categories = params.getlist("category")
        if categories:
            queryset = queryset.filter(Q(category__name__in=categories) | Q(category__slug__in=categories))
        try:
            if params.get("minPrice"):
                minimum = Decimal(params["minPrice"])
                if minimum < 0:
                    raise ValueError
                queryset = queryset.filter(price__gte=minimum)
            if params.get("maxPrice"):
                maximum = Decimal(params["maxPrice"])
                if maximum < 0:
                    raise ValueError
                queryset = queryset.filter(price__lte=maximum)
            if params.get("minRating"):
                rating = Decimal(params["minRating"])
                if rating < 0 or rating > 5:
                    raise ValueError
                queryset = queryset.filter(average_rating__gte=rating)
            if params.get("minPrice") and params.get("maxPrice") and minimum > maximum:
                raise ValidationError({"price": "Minimum price cannot exceed maximum price."})
        except (InvalidOperation, ValueError, TypeError):
            raise ValidationError({"filters": "Price filters must be non-negative numbers; rating must be between 0 and 5."}) from None
        if params.get("inStock", "").lower() == "true":
            queryset = queryset.filter(stock__gt=0)
        if params.get("discounted", "").lower() == "true":
            queryset = queryset.filter(previous_price__gt=F("price"))
        if params.get("featured", "").lower() == "true":
            queryset = queryset.filter(is_featured=True)
        sort = params.get("sort", "popular")
        sort_fields = {
            "popular": ("-popularity", "-created_at"),
            "newest": ("-created_at",),
            "price-asc": ("price",),
            "price-desc": ("-price",),
            "rating": ("-average_rating", "-approved_review_count", "-popularity"),
        }
        if sort not in sort_fields:
            raise ValidationError({"sort": "Use popular, newest, price-asc, price-desc, or rating."})
        return queryset.order_by(*sort_fields[sort])

    def get_serializer_class(self):
        return ProductManageSerializer if self.action in {"create", "update", "partial_update"} else ProductSerializer

    def perform_create(self, serializer):
        user = self.request.user
        seller = None
        status_value = Product.Status.PUBLISHED
        if user.role == "seller":
            seller = user.seller_profile
            status_value = Product.Status.PENDING
        serializer.save(seller=seller, status=status_value)

    @action(detail=False, methods=["get"], permission_classes=[permissions.AllowAny])
    def featured(self, request):
        queryset = self.get_queryset().filter(is_featured=True)
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    @action(detail=False, methods=["get"], permission_classes=[permissions.AllowAny])
    def new_arrivals(self, request):
        queryset = self.get_queryset().order_by("-created_at")
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    @action(detail=False, methods=["get"], permission_classes=[permissions.AllowAny])
    def best_sellers(self, request):
        queryset = self.get_queryset().order_by("-popularity", "-created_at")
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page is not None else queryset, many=True)
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    @action(detail=True, methods=["get"], permission_classes=[permissions.AllowAny])
    def reviews(self, request, slug=None):
        product = self.get_object()
        reviews = Review.objects.filter(product=product, is_approved=True).select_related("customer")
        page = self.paginate_queryset(reviews)
        serializer = ReviewSerializer(page if page is not None else reviews, many=True, context=self.get_serializer_context())
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)

    @action(detail=True, methods=["get"], permission_classes=[permissions.AllowAny])
    def related(self, request, slug=None):
        product = self.get_object()
        queryset = published_products().filter(category=product.category).exclude(pk=product.pk).select_related("category").prefetch_related("images")
        page = self.paginate_queryset(queryset)
        serializer = ProductSerializer(page if page is not None else queryset, many=True, context=self.get_serializer_context())
        return self.get_paginated_response(serializer.data) if page is not None else Response(serializer.data)


class ProductReviewCreateView(generics.CreateAPIView):
    serializer_class = ReviewSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        if self.request.user.role != self.request.user.Role.CUSTOMER:
            raise ValidationError({"detail": "Only customer accounts can submit product reviews."})
        product = get_object_or_404(published_products(), slug=self.kwargs["slug"])
        serializer.save(product=product)

    def get_queryset(self):
        return Review.objects.none()
