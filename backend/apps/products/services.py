from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import Category, Product, ProductVariant


class ProductService:

    @staticmethod
    def validate_category(category, is_archived=False):
        if not category:
            raise ValidationError({
                "category": "A product must belong to a category."
            })

        if not is_archived and (
            category.is_archived or not category.is_active
        ):
            raise ValidationError({
                "category": "Select an active category."
            })

    @staticmethod
    @transaction.atomic
    def create_product(validated_data):
        variants_data = validated_data.pop("variants", [])

        category = validated_data.get("category")
        is_archived = validated_data.get("is_archived", False)

        ProductService.validate_category(category, is_archived)

        if not variants_data:
            raise ValidationError({
                "variants": "A product must have at least one variant."
            })

        product = Product.objects.create(**validated_data)

        for variant_data in variants_data:
            ProductVariant.objects.create(
                product=product,
                **variant_data,
            )

        return product

    @staticmethod
    @transaction.atomic
    def update_product(product, validated_data):
        variants_data = validated_data.pop("variants", None)

        category = validated_data.get(
            "category",
            product.category,
        )
        is_archived = validated_data.get(
            "is_archived",
            product.is_archived,
        )

        ProductService.validate_category(category, is_archived)

        for field, value in validated_data.items():
            setattr(product, field, value)

        product.save()

        if variants_data is not None:
            ProductService.update_variants(
                product,
                variants_data,
            )

        if not product.variants.exists():
            raise ValidationError({
                "variants": (
                    "A product must have at least one variant."
                )
            })

        # Invalidate prefetched relationships after modifying variants.
        if hasattr(product, "_prefetched_objects_cache"):
            product._prefetched_objects_cache.clear()

        return product

    @staticmethod
    def update_variants(product, variants_data):
        submitted_ids = [
            item["id"]
            for item in variants_data
            if "id" in item
        ]

        if len(submitted_ids) != len(set(submitted_ids)):
            raise ValidationError({
                "variants": (
                    "A variant ID cannot be submitted more than once."
                )
            })

        existing_variants = {
            variant.id: variant
            for variant in product.variants.select_for_update()
        }

        for variant_data in variants_data:
            variant_data = variant_data.copy()
            variant_id = variant_data.pop("id", None)

            if variant_id is None:
                ProductVariant.objects.create(
                    product=product,
                    **variant_data,
                )
                continue

            variant = existing_variants.get(variant_id)

            if variant is None:
                raise ValidationError({
                    "variants": (
                        f"Variant {variant_id} does not belong "
                        "to this product."
                    )
                })

            stock = variant_data.pop("stock", None)

            for field, value in variant_data.items():
                setattr(variant, field, value)

            if variant_data:
                variant.save()

            if stock is not None:
                ProductService.adjust_stock(
                    variant,
                    stock,
                )

        return product

    @staticmethod
    @transaction.atomic
    def adjust_stock(variant, stock):
        from apps.checkout.services import CheckoutService

        variant = ProductVariant.objects.select_for_update().get(
            pk=variant.pk,
        )

        reserved_quantity = CheckoutService.get_reserved_quantity(
            variant.id
        )

        if stock < reserved_quantity:
            raise ValidationError({
                "stock": (
                    f"Cannot set stock below {reserved_quantity}."
                    "That quantity is reserved by active checkouts."
                )
            })

        variant.stock = stock
        variant.save(update_fields=["stock"])

        return variant


class CategoryService:

    @staticmethod
    @transaction.atomic
    def create_category(validated_data):
        return Category.objects.create(**validated_data)

    @staticmethod
    @transaction.atomic
    def update_category(category, validated_data):
        is_archiving = validated_data.get(
            "is_archived",
            category.is_archived,
        )

        if is_archiving and not category.is_archived:
            products_remaining = category.products.filter(
                is_archived=False,
            ).exists()

            if products_remaining:
                raise ValidationError(
                    "Archive or move all products in this category first."
                )

        for field, value in validated_data.items():
            setattr(category, field, value)

        category.save()

        return category