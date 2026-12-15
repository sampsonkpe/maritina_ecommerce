from rest_framework import serializers

from .models import (
    Category,
    Product,
    ProductImage,
    ProductVariant,
    ProductSettings,
    InventoryAlert,
    AvailabilitySubscription,
    ProductEnquiry,
)


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "description",
            "image",
            "is_active",
            "is_archived",
        ]
        read_only_fields = ["id"]

    def validate(self, attrs):
        is_active = attrs.get(
            "is_active",
            self.instance.is_active if self.instance else True,
        )
        is_archived = attrs.get(
            "is_archived",
            self.instance.is_archived if self.instance else False,
        )

        if is_archived:
            attrs["is_active"] = False
        elif is_active:
            attrs["is_archived"] = False

        final_is_archived = attrs.get(
            "is_archived",
            self.instance.is_archived if self.instance else False,
        )

        if final_is_archived and self.instance:
            products_remaining = self.instance.products.filter(
                is_archived=False,
            ).exists()

            if products_remaining:
                raise serializers.ValidationError({
                    "is_archived": (
                        "Archive or move all products in this category "
                        "before archiving the category."
                    )
                })

        return attrs


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = [
            "id",
            "product",
            "image",
            "is_primary",
            "is_archived",
            "display_order",
            "created_at",
        ]
        read_only_fields = fields


class ProductVariantSerializer(serializers.ModelSerializer):
    effective_low_stock_threshold = serializers.IntegerField(
        read_only=True,
    )

    reserved_stock = serializers.SerializerMethodField()
    available_stock = serializers.SerializerMethodField()
    is_low_stock = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "product",
            "name",
            "price",
            "stock",
            "low_stock_threshold",
            "effective_low_stock_threshold",
            "is_available",
            "reserved_stock",
            "available_stock",
            "is_low_stock",
        ]
        read_only_fields = fields

    def get_reserved_stock(self, obj):
        reserved_stock = getattr(
            obj,
            "reserved_stock",
            None,
        )

        if reserved_stock is not None:
            return reserved_stock

        from apps.checkout.services import CheckoutService

        return CheckoutService.get_reserved_quantity(obj.pk)

    def get_available_stock(self, obj):
        calculated_available_stock = getattr(
            obj,
            "calculated_available_stock",
            None,
        )

        if calculated_available_stock is not None:
            return calculated_available_stock

        return max(
            obj.stock - self.get_reserved_stock(obj),
            0,
        )

    def get_is_low_stock(self, obj):
        available_stock = self.get_available_stock(obj)
        threshold = obj.effective_low_stock_threshold

        return (
            available_stock > 0
            and available_stock <= threshold
        )


class ProductVariantInputSerializer(serializers.ModelSerializer):
    """
    Input serializer for adding or updating product variants.

    Existing variants are identified by ID.
    New variants must include name, price and stock.
    """

    id = serializers.IntegerField(required=False)

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "name",
            "price",
            "stock",
            "low_stock_threshold",
        ]
        extra_kwargs = {
            "name": {"required": False},
            "price": {"required": False},
            "stock": {"required": False},
            "low_stock_threshold": {
                "required": False,
                "allow_null": True,
            },
        }

    def validate(self, attrs):
        variant_id = attrs.get("id")

        if variant_id is None:
            required_fields = ["name", "price", "stock"]
            missing_fields = [
                field
                for field in required_fields
                if field not in attrs
            ]

            if missing_fields:
                raise serializers.ValidationError({
                    field: "This field is required when creating a variant."
                    for field in missing_fields
                })

        return attrs


class ProductSerializer(serializers.ModelSerializer):
    images = ProductImageSerializer(
        many=True,
        read_only=True,
    )

    # Writable input. The service handles variant creation and updates.
    variants = ProductVariantInputSerializer(
        many=True,
        required=False,
        write_only=True,
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "category",
            "name",
            "description",
            "image",
            "is_active",
            "is_archived",
            "created_at",
            "images",
            "variants",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "images",
        ]

    def validate(self, attrs):
        is_active = attrs.get(
            "is_active",
            self.instance.is_active if self.instance else True,
        )
        is_archived = attrs.get(
            "is_archived",
            self.instance.is_archived if self.instance else False,
        )

        if is_archived:
            attrs["is_active"] = False
        elif is_active:
            attrs["is_archived"] = False

        category = attrs.get(
            "category",
            self.instance.category if self.instance else None,
        )

        final_is_archived = attrs.get(
            "is_archived",
            self.instance.is_archived if self.instance else False,
        )

        if category and not final_is_archived:
            if category.is_archived or not category.is_active:
                raise serializers.ValidationError({
                    "category": (
                        "Products can only belong to active categories."
                    )
                })

        variants_provided = "variants" in attrs
        variants = attrs.get("variants", [])

        if not self.instance and not variants:
            raise serializers.ValidationError({
                "variants": (
                    "A product must have at least one variant."
                )
            })

        if self.instance:
            existing_variants = self.instance.variants.exists()

            if not existing_variants and not variants_provided:
                raise serializers.ValidationError({
                    "variants": (
                        "Add at least one variant to this product."
                    )
                })

        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)

        data["variants"] = ProductVariantSerializer(
            instance.variants.all(),
            many=True,
        ).data

        return data


class ProductSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductSettings
        fields = ["low_stock_threshold"]


class InventoryStockAdjustmentSerializer(serializers.Serializer):
    stock = serializers.IntegerField(min_value=0)


class InventoryAlertSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(
        source="variant.product.name",
        read_only=True,
    )

    variant_name = serializers.CharField(
        source="variant.name",
        read_only=True,
    )

    class Meta:
        model = InventoryAlert
        fields = [
            "id",
            "product_name",
            "variant",
            "variant_name",
            "alert_type",
            "status",
            "stock_at_creation",
            "threshold_at_creation",
            "created_at",
            "acknowledged_at",
            "resolved_at",
        ]
        read_only_fields = fields


class ProductImageUploadSerializer(serializers.Serializer):
    image = serializers.ImageField()
    is_primary = serializers.BooleanField(required=False, default=False)
    display_order = serializers.IntegerField(required=False, default=0)


class ProductImageReorderSerializer(serializers.Serializer):
    images = serializers.ListField(
        child=serializers.DictField(),
        allow_empty=False,
    )

    def validate_images(self, value):
        validated_images = []
        seen_ids = set()

        for item in value:
            image_id = item.get("id")
            display_order = item.get("display_order")

            # bool is a subclass of int in Python, so reject it explicitly.
            if isinstance(image_id, bool) or not isinstance(image_id, int) or image_id <= 0:
                raise serializers.ValidationError(
                    "Every image must have a valid ID."
                )

            if image_id in seen_ids:
                raise serializers.ValidationError(
                    "An image cannot appear more than once."
                )

            if (
                isinstance(display_order, bool)
                or not isinstance(display_order, int)
                or display_order < 0
            ):
                raise serializers.ValidationError(
                    "Display order must be a non-negative integer."
                )

            seen_ids.add(image_id)
            validated_images.append({
                "id": image_id,
                "display_order": display_order,
            })

        return validated_images


class AvailabilitySubscriptionCreateSerializer(serializers.Serializer):
    variant = serializers.PrimaryKeyRelatedField(
        queryset=ProductVariant.objects.select_related(
            "product",
            "product__category",
        )
    )

    name = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
    )

    email = serializers.EmailField()


class AvailabilitySubscriptionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(
        source="variant.product.name",
        read_only=True,
    )

    variant_name = serializers.CharField(
        source="variant.name",
        read_only=True,
    )

    class Meta:
        model = AvailabilitySubscription
        fields = [
            "id",
            "variant",
            "product_name",
            "variant_name",
            "name",
            "email",
            "status",
            "created_at",
            "notified_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "created_at",
            "notified_at",
        ]


class AvailabilitySubscriptionStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            AvailabilitySubscription.Status.NOTIFIED,
            AvailabilitySubscription.Status.CANCELLED,
        ]
    )


class ProductEnquiryCreateSerializer(serializers.ModelSerializer):
    product = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.select_related("category")
    )

    variant = serializers.PrimaryKeyRelatedField(
        queryset=ProductVariant.objects.select_related("product"),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = ProductEnquiry
        fields = [
            "product",
            "variant",
            "customer_name",
            "email",
            "phone",
            "message",
        ]

    def validate(self, attrs):
        product = attrs["product"]
        variant = attrs.get("variant")

        if variant and variant.product_id != product.id:
            raise serializers.ValidationError({
                "variant": "The selected variant does not belong to this product."
            })

        return attrs


class ProductEnquirySerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(
        source="product.name",
        read_only=True,
    )

    variant_name = serializers.CharField(
        source="variant.name",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = ProductEnquiry
        fields = [
            "id",
            "product",
            "product_name",
            "variant",
            "variant_name",
            "customer_name",
            "email",
            "phone",
            "message",
            "status",
            "admin_notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "product",
            "variant",
            "customer_name",
            "email",
            "phone",
            "message",
            "created_at",
            "updated_at",
        ]