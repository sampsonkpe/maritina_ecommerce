from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import Category, Product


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
        category = validated_data.get("category")
        is_archived = validated_data.get("is_archived", False)

        ProductService.validate_category(category, is_archived)

        return Product.objects.create(**validated_data)

    @staticmethod
    @transaction.atomic
    def update_product(product, validated_data):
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

        return product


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