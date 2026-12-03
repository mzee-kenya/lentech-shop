from pathlib import Path

from django.db import IntegrityError, transaction
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers

from .models import Category, Product, ProductImage, Review

MAX_IMAGE_SIZE = 5 * 1024 * 1024
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def validate_image_file(uploaded_file):
    if uploaded_file.size > MAX_IMAGE_SIZE:
        raise serializers.ValidationError("Images must be no larger than 5 MB.")
    if Path(uploaded_file.name).suffix.lower() not in ALLOWED_IMAGE_EXTENSIONS:
        raise serializers.ValidationError("Upload a JPG, PNG, or WebP image.")
    try:
        image = Image.open(uploaded_file)
        if image.format not in {"JPEG", "PNG", "WEBP"}:
            raise serializers.ValidationError("Upload a JPG, PNG, or WebP image.")
        image.verify()
    except (UnidentifiedImageError, OSError) as exc:
        raise serializers.ValidationError("The uploaded file is not a valid image.") from exc
    finally:
        uploaded_file.seek(0)
    if not uploaded_file.content_type.startswith("image/"):
        raise serializers.ValidationError("The uploaded file must be an image.")
    return uploaded_file


class CategorySerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "display_label", "slug", "description", "image", "is_active"]

    def get_image(self, obj: Category) -> str | None:
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url

    def validate_image(self, value):
        return validate_image_file(value)


class ProductSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source="slug", read_only=True)
    category = serializers.CharField(source="category.name", read_only=True)
    categoryLabel = serializers.CharField(source="category_label", read_only=True)
    previousPrice = serializers.DecimalField(source="previous_price", max_digits=12, decimal_places=2, allow_null=True, read_only=True)
    rating = serializers.SerializerMethodField()
    reviews = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    gallery = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    badge = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "name", "category", "categoryLabel", "description", "price",
            "previousPrice", "rating", "reviews", "image", "gallery", "stock",
            "popularity", "createdAt", "badge", "specifications",
        ]

    def get_rating(self, obj: Product) -> float:
        average = getattr(obj, "average_rating", None)
        return round(float(average), 1) if average is not None else 0

    def get_reviews(self, obj: Product) -> int:
        return int(getattr(obj, "approved_review_count", 0))

    def _absolute_url(self, file_field) -> str | None:
        if not file_field:
            return None
        request = self.context.get("request")
        url = file_field.url
        return request.build_absolute_uri(url) if request else url

    def get_image(self, obj: Product) -> str | None:
        primary = next((image for image in obj.images.all() if image.is_primary), None)
        return self._absolute_url(primary.image if primary else obj.image)

    def get_gallery(self, obj: Product) -> list[str]:
        gallery = [self._absolute_url(item.image) for item in obj.images.all()]
        gallery = [url for url in gallery if url]
        if not gallery and obj.image:
            gallery = [self._absolute_url(obj.image)]
        return gallery

    def get_badge(self, obj: Product) -> str | None:
        if obj.is_discounted:
            return "Good value"
        return "Bestseller" if obj.popularity >= 90 else None


class ProductManageSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(slug_field="slug", queryset=Category.objects.filter(is_active=True))
    image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = Product
        fields = [
            "id", "name", "slug", "description", "category", "price",
            "previous_price", "stock", "sku", "image", "specifications",
            "status", "is_featured",
        ]
        read_only_fields = ["id", "slug", "status", "is_featured"]

    def validate_image(self, value):
        return validate_image_file(value) if value else value

    def validate_specifications(self, value):
        if not isinstance(value, list) or any(
            not isinstance(item, dict)
            or set(item) - {"label", "value"}
            or not isinstance(item.get("label"), str)
            or not isinstance(item.get("value"), str)
            for item in value
        ):
            raise serializers.ValidationError("Specifications must be a list of {label, value} objects.")
        return value

    def validate(self, attrs: dict) -> dict:
        previous = attrs.get("previous_price", getattr(self.instance, "previous_price", None))
        price = attrs.get("price", getattr(self.instance, "price", None))
        if previous is not None and price is not None and previous <= price:
            raise serializers.ValidationError({"previous_price": "Previous price must exceed the current price."})
        return attrs


class ReviewSerializer(serializers.ModelSerializer):
    customerName = serializers.CharField(source="customer.full_name", read_only=True)

    class Meta:
        model = Review
        fields = ["id", "customerName", "rating", "review_text", "created_at"]
        read_only_fields = ["id", "customerName", "created_at"]

    def create(self, validated_data: dict) -> Review:
        validated_data["customer"] = self.context["request"].user
        try:
            with transaction.atomic():
                return super().create(validated_data)
        except IntegrityError as exc:
            if Review.objects.filter(
                customer=validated_data["customer"],
                product=validated_data["product"],
            ).exists():
                raise serializers.ValidationError(
                    {"detail": "You have already reviewed this product."}
                ) from exc
            raise
