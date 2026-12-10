from rest_framework import serializers

from .models import (
    Category,
    Product,
    ProductImage,
    ProductVariant,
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
        read_only_fields = [
            "id",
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

        # Archiving takes precedence if both are requested.
        if is_archived:
            attrs["is_active"] = False

        elif is_active:
            attrs["is_archived"] = False

        # A category cannot be archived while it still has
        # products that have not been archived.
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
        read_only_fields = [
            "id",
            "product",
            "image",
            "is_primary",
            "is_archived",
            "display_order",
            "created_at",
        ]


class ProductVariantSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.BooleanField(
        read_only=True,
    )

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "product",
            "name",
            "price",
            "stock",
            "low_stock_threshold",
            "is_available",
            "is_low_stock",
        ]
        read_only_fields = [
            "id",
            "product",
            "is_available",
            "is_low_stock",
        ]


class ProductSerializer(serializers.ModelSerializer):
    images = ProductImageSerializer(
        many=True,
        read_only=True,
    )

    variants = ProductVariantSerializer(
        many=True,
        read_only=True,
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
            "variants",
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

        # Archiving takes precedence if both are requested.
        if is_archived:
            attrs["is_active"] = False

        elif is_active:
            attrs["is_archived"] = False

        # Resolve the category and final lifecycle state.
        category = attrs.get(
            "category",
            self.instance.category if self.instance else None,
        )

        final_is_archived = attrs.get(
            "is_archived",
            self.instance.is_archived if self.instance else False,
        )

        # An unarchived product must belong to an active category.
        if category and not final_is_archived:
            if category.is_archived or not category.is_active:
                raise serializers.ValidationError({
                    "category": (
                        "Products can only belong to active categories."
                    )
                })

        return attrs