from django.db import transaction
from rest_framework.exceptions import ValidationError
from django.utils import timezone

from .models import Category, Product, ProductVariant, InventoryAlert


class InventoryAlertService:

    @staticmethod
    @transaction.atomic
    def sync_variant_alerts(variant):
        variant = ProductVariant.objects.select_for_update().get(
            pk=variant.pk,
        )

        current_alert_type = None

        if variant.stock == 0:
            current_alert_type = InventoryAlert.AlertType.OUT_OF_STOCK

        elif variant.stock <= variant.effective_low_stock_threshold:
            current_alert_type = InventoryAlert.AlertType.LOW_STOCK

        active_statuses = [
            InventoryAlert.Status.OPEN,
            InventoryAlert.Status.ACKNOWLEDGED,
        ]

        active_alerts = InventoryAlert.objects.select_for_update().filter(
            variant=variant,
            status__in=active_statuses,
        )

        for alert in active_alerts:
            if alert.alert_type != current_alert_type:
                alert.status = InventoryAlert.Status.RESOLVED
                alert.resolved_at = timezone.now()
                alert.save(update_fields=["status", "resolved_at"])

        if current_alert_type is None:
            return None

        alert = InventoryAlert.objects.select_for_update().filter(
            variant=variant,
            alert_type=current_alert_type,
            status__in=active_statuses,
        ).first()

        if alert is None:
            alert = InventoryAlert.objects.create(
                variant=variant,
                alert_type=current_alert_type,
                stock_at_creation=variant.stock,
                threshold_at_creation=(
                    variant.effective_low_stock_threshold
                ),
            )

        return alert

    @staticmethod
    @transaction.atomic
    def acknowledge_alert(alert):
        alert = InventoryAlert.objects.select_for_update().get(
            pk=alert.pk,
        )

        if alert.status == InventoryAlert.Status.RESOLVED:
            raise ValidationError(
                "A resolved alert cannot be acknowledged."
            )

        if alert.status == InventoryAlert.Status.OPEN:
            alert.status = InventoryAlert.Status.ACKNOWLEDGED
            alert.acknowledged_at = timezone.now()
            alert.save(
                update_fields=["status", "acknowledged_at"],
            )

        return alert

    @staticmethod
    @transaction.atomic
    def resolve_alert(alert):
        alert = InventoryAlert.objects.select_for_update().get(
            pk=alert.pk,
        )

        if alert.status != InventoryAlert.Status.RESOLVED:
            alert.status = InventoryAlert.Status.RESOLVED
            alert.resolved_at = timezone.now()
            alert.save(
                update_fields=["status", "resolved_at"],
            )

        return alert
    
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
            variant = ProductVariant.objects.create(
                product=product,
                **variant_data,
            )

            InventoryAlertService.sync_variant_alerts(variant)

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
                InventoryAlertService.sync_variant_alerts(variant)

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
                InventoryAlertService.sync_variant_alerts(variant)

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

        InventoryAlertService.sync_variant_alerts(variant)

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