# backend/apps/products/services.py

import logging

from django.db import transaction
from django.conf import settings
from django.core.mail import send_mail
from cloudinary import uploader
from maritina_ecommerce.cloudinary_config import configure_cloudinary
from rest_framework.exceptions import ValidationError
from django.utils import timezone

from .models import (
    Category,
    Product,
    ProductVariant,
    ProductImage,
    InventoryAlert,
    AvailabilitySubscription,
    ProductEnquiry,
)

logger = logging.getLogger(__name__)


class InventoryAlertService:

    @staticmethod
    @transaction.atomic
    def sync_variant_alerts(variant):
        from apps.checkout.services import CheckoutService

        variant = ProductVariant.objects.select_for_update().get(
            pk=variant.pk,
        )

        reserved_quantity = CheckoutService.get_reserved_quantity(
            variant.id
        )

        available_stock = max(
            variant.stock - reserved_quantity,
            0,
        )

        current_alert_type = None

        if available_stock == 0:
            current_alert_type = InventoryAlert.AlertType.OUT_OF_STOCK

        elif available_stock <= variant.effective_low_stock_threshold:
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
    def activate_product(product):
        product = Product.objects.select_for_update().select_related(
            "category",
        ).get(pk=product.pk)

        if product.is_archived:
            raise ValidationError(
                "Restore an archived product before activating it."
            )

        if product.is_active:
            raise ValidationError(
                "This product is already active."
            )

        ProductService.validate_category(product.category)

        if not product.variants.exists():
            raise ValidationError({
                "variants": "A product must have at least one variant."
            })

        product.is_active = True
        product.save(update_fields=["is_active"])

        return product

    @staticmethod
    @transaction.atomic
    def deactivate_product(product):
        product = Product.objects.select_for_update().get(
            pk=product.pk,
        )

        if product.is_archived:
            raise ValidationError(
                "Restore an archived product before deactivating it."
            )

        if not product.is_active:
            raise ValidationError(
                "This product is already inactive."
            )

        product.is_active = False
        product.save(update_fields=["is_active"])

        return product

    @staticmethod
    @transaction.atomic
    def archive_product(product):
        product = Product.objects.select_for_update().get(
            pk=product.pk,
        )

        if product.is_archived:
            raise ValidationError(
                "This product is already archived."
            )

        product.is_archived = True
        product.save(update_fields=["is_archived"])

        return product

    @staticmethod
    @transaction.atomic
    def restore_product(product):
        product = Product.objects.select_for_update().select_related(
            "category",
        ).get(pk=product.pk)

        if not product.is_archived:
            raise ValidationError(
                "This product is not archived."
            )

        # Only products that were previously active need an active
        # category and at least one variant to be restored.
        if product.previous_is_active is True:
            ProductService.validate_category(product.category)

            if not product.variants.exists():
                raise ValidationError({
                    "variants": (
                        "Add at least one variant before restoring "
                        "this product to Active."
                    )
                })

        product.is_archived = False
        product.save(update_fields=["is_archived"])

        return product
    

    @staticmethod
    @transaction.atomic
    def create_product(validated_data):
        validated_data = validated_data.copy()

        if {
            "is_active",
            "is_archived",
            "previous_is_active",
        } & validated_data.keys():
            raise ValidationError({
                "status": (
                    "Product lifecycle must be managed "
                    "through the dedicated lifecycle operations."
                )
            })

        variants_data = validated_data.pop("variants", [])

        category = validated_data.get("category")

        ProductService.validate_category(category)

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
        validated_data = validated_data.copy()
        variants_data = validated_data.pop("variants", None)

        if {"is_active", "is_archived"} & validated_data.keys():
            raise ValidationError({
                "status": (
                    "Product lifecycle changes must use the "
                    "dedicated lifecycle operations."
                )
            })

        category = validated_data.get(
            "category",
            product.category,
        )

        ProductService.validate_category(
            category,
            product.is_archived or not product.is_active,
        )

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

        if hasattr(product, "_prefetched_objects_cache"):
            product._prefetched_objects_cache.clear()

        return product

    @staticmethod
    @transaction.atomic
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

        invalid_ids = [
            variant_id
            for variant_id in submitted_ids
            if variant_id not in existing_variants
        ]

        if invalid_ids:
            raise ValidationError({
                "variants": (
                    f"Variant IDs do not belong to this product: "
                    f"{invalid_ids}."
                )
            })

        for submitted_variant_data in variants_data:
            variant_data = submitted_variant_data.copy()
            variant_id = variant_data.pop("id", None)

            if variant_id is None:
                variant = ProductVariant.objects.create(
                    product=product,
                    **variant_data,
                )

                InventoryAlertService.sync_variant_alerts(variant)
                continue

            variant = existing_variants[variant_id]

            stock = variant_data.pop("stock", None)

            for field, value in variant_data.items():
                setattr(variant, field, value)

            if variant_data:
                variant.save()

            if stock is not None and stock != variant.stock:
                ProductService.adjust_stock(
                    variant,
                    stock,
                )
            else:
                InventoryAlertService.sync_variant_alerts(variant)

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
                    f"Cannot set stock below {reserved_quantity}. "
                    "That quantity is reserved by active checkouts."
                )
            })

        variant.stock = stock
        variant.save(update_fields=["stock"])

        InventoryAlertService.sync_variant_alerts(variant)

        available_stock = max(
            variant.stock - reserved_quantity,
            0,
        )

        if available_stock > 0:
            AvailabilitySubscriptionService.notify_available_subscribers(
                variant
            )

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


class ProductImageService:

    @staticmethod
    @transaction.atomic
    def upload_image(
        product,
        image,
        is_primary=False,
        display_order=0,
    ):
        product = Product.objects.select_for_update().get(
            pk=product.pk,
        )

        configure_cloudinary()

        upload_result = uploader.upload(
            image,
            folder="kahwe/products",
        )

        if is_primary:
            ProductImage.objects.filter(
                product=product,
                is_archived=False,
                is_primary=True,
            ).update(is_primary=False)

        product_image = ProductImage.objects.create(
            product=product,
            image=upload_result["secure_url"],
            is_primary=is_primary,
            display_order=display_order,
        )

        if not ProductImage.objects.filter(
            product=product,
            is_archived=False,
            is_primary=True,
        ).exists():
            product_image.is_primary = True
            product_image.save(update_fields=["is_primary"])

        return product_image

    @staticmethod
    @transaction.atomic
    def set_primary(product, image):
        product = Product.objects.select_for_update().get(
            pk=product.pk,
        )

        image = ProductImage.objects.select_for_update().get(
            pk=image.pk,
            product=product,
            is_archived=False,
        )

        ProductImage.objects.filter(
            product=product,
            is_archived=False,
            is_primary=True,
        ).exclude(
            pk=image.pk,
        ).update(is_primary=False)

        image.is_primary = True
        image.save(update_fields=["is_primary"])

        return image

    @staticmethod
    @transaction.atomic
    def archive_image(product, image):
        product = Product.objects.select_for_update().get(
            pk=product.pk,
        )

        image = ProductImage.objects.select_for_update().get(
            pk=image.pk,
            product=product,
        )

        if image.is_archived:
            return image

        was_primary = image.is_primary

        image.is_archived = True
        image.is_primary = False
        image.save(update_fields=["is_archived", "is_primary"])

        if was_primary:
            replacement = ProductImage.objects.filter(
                product=product,
                is_archived=False,
            ).order_by(
                "display_order",
                "id",
            ).first()

            if replacement:
                replacement.is_primary = True
                replacement.save(update_fields=["is_primary"])

        return image

    @staticmethod
    @transaction.atomic
    def restore_image(product, image):
        product = Product.objects.select_for_update().get(
            pk=product.pk,
        )

        image = ProductImage.objects.select_for_update().get(
            pk=image.pk,
            product=product,
        )

        if not image.is_archived:
            return image

        has_primary = ProductImage.objects.filter(
            product=product,
            is_archived=False,
            is_primary=True,
        ).exists()

        image.is_archived = False
        image.is_primary = not has_primary
        image.save(update_fields=["is_archived", "is_primary"])

        return image

    @staticmethod
    @transaction.atomic
    def reorder_images(product, images_data):
        product = Product.objects.select_for_update().get(
            pk=product.pk,
        )

        image_ids = [
            item["id"]
            for item in images_data
        ]

        images = {
            image.id: image
            for image in ProductImage.objects.select_for_update().filter(
                product=product,
                is_archived=False,
                id__in=image_ids,
            )
        }

        if len(images) != len(image_ids):
            raise ValidationError({
                "images": (
                    "One or more images do not belong to this product "
                    "or are archived."
                )
            })

        for item in images_data:
            image = images[item["id"]]
            image.display_order = item["display_order"]
            image.save(update_fields=["display_order"])

        return ProductImage.objects.filter(
            product=product,
            is_archived=False,
        ).order_by("display_order", "id")


class AvailabilitySubscriptionService:

    @staticmethod
    @transaction.atomic
    def create_subscription(
        variant,
        email,
        name="",
        user=None,
    ):
        from apps.checkout.services import CheckoutService

        variant = ProductVariant.objects.select_for_update().select_related(
            "product",
            "product__category",
        ).get(pk=variant.pk)

        product = variant.product
        category = product.category

        if (
            not product.is_active
            or product.is_archived
            or not category.is_active
            or category.is_archived
        ):
            raise ValidationError({
                "variant": "This product is not currently available."
            })

        reserved_quantity = CheckoutService.get_reserved_quantity(
            variant.id
        )

        available_stock = max(
            variant.stock - reserved_quantity,
            0,
        )

        if available_stock > 0:
            raise ValidationError({
                "variant": (
                    "This variant is currently available. "
                    "An availability notification is not needed."
                )
            })

        email = email.strip().lower()

        subscription, created = (
            AvailabilitySubscription.objects.get_or_create(
                variant=variant,
                email=email,
                status=AvailabilitySubscription.Status.ACTIVE,
                defaults={
                    "name": name,
                    "user": user,
                },
            )
        )

        if not created:
            if name and not subscription.name:
                subscription.name = name
                subscription.save(update_fields=["name"])

            if user and not subscription.user:
                subscription.user = user
                subscription.save(update_fields=["user"])

        return subscription

    @staticmethod
    def notify_available_subscribers(variant):
        variant_id = variant.pk

        transaction.on_commit(
            lambda: AvailabilitySubscriptionService._send_available_notifications(
                variant_id
            ),
            robust=True,
        )

    @staticmethod
    def _send_available_notifications(variant_id):
        from apps.checkout.services import CheckoutService

        variant = ProductVariant.objects.select_related(
            "product",
            "product__category",
        ).filter(pk=variant_id).first()

        if variant is None:
            return 0

        product = variant.product
        category = product.category

        if (
            not product.is_active
            or product.is_archived
            or not category.is_active
            or category.is_archived
        ):
            return 0

        reserved_quantity = CheckoutService.get_reserved_quantity(
            variant.id
        )

        if variant.stock - reserved_quantity <= 0:
            return 0

        subscriptions = AvailabilitySubscription.objects.filter(
            variant=variant,
            status=AvailabilitySubscription.Status.ACTIVE,
        )

        notified_count = 0

        for subscription in subscriptions:
            try:
                sent_count = send_mail(
                    subject=f"{product.name} is available again",
                    message=(
                        f"Hello {subscription.name or 'there'},\n\n"
                        f"{product.name} - {variant.name} "
                        "is available again.\n\n"
                        "You can now visit our store to place your order."
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[subscription.email],
                    fail_silently=False,
                )

                if sent_count <= 0:
                    logger.warning(
                        "Availability notification was not sent "
                        "to subscription %s.",
                        subscription.pk,
                    )
                    continue

                updated = AvailabilitySubscription.objects.filter(
                    pk=subscription.pk,
                    status=AvailabilitySubscription.Status.ACTIVE,
                ).update(
                    status=AvailabilitySubscription.Status.NOTIFIED,
                    notified_at=timezone.now(),
                )

                notified_count += updated

            except Exception:
                logger.exception(
                    "Failed to send availability notification "
                    "for subscription %s.",
                    subscription.pk,
                )

        return notified_count

    @staticmethod
    @transaction.atomic
    def update_subscription_status(subscription, status):
        subscription = AvailabilitySubscription.objects.select_for_update().get(
            pk=subscription.pk,
        )

        subscription.status = status

        if status == AvailabilitySubscription.Status.NOTIFIED:
            subscription.notified_at = timezone.now()
            subscription.save(
                update_fields=["status", "notified_at"],
            )
        else:
            subscription.save(update_fields=["status"])

        return subscription


class ProductEnquiryService:

    @staticmethod
    @transaction.atomic
    def create_enquiry(validated_data, user=None):
        product = validated_data["product"]
        variant = validated_data.get("variant")

        product = Product.objects.select_related(
            "category",
        ).get(pk=product.pk)

        category = product.category

        if (
            not product.is_active
            or product.is_archived
            or not category.is_active
            or category.is_archived
        ):
            raise ValidationError({
                "product": "Enquiries cannot be submitted for this product."
            })

        if variant:
            variant = ProductVariant.objects.get(
                pk=variant.pk,
                product=product,
            )

            from apps.checkout.services import CheckoutService

            reserved_quantity = CheckoutService.get_reserved_quantity(
                variant.id
            )
            available_stock = max(
                variant.stock - reserved_quantity,
                0,
            )

            if available_stock > 0:
                raise ValidationError({
                    "variant": (
                        "This variant is currently available. "
                        "An availability enquiry is not needed."
                    )
                })

        return ProductEnquiry.objects.create(
            user=user,
            **validated_data,
        )

    @staticmethod
    @transaction.atomic
    def update_enquiry(enquiry, validated_data):
        enquiry = ProductEnquiry.objects.select_for_update().get(
            pk=enquiry.pk,
        )

        for field, value in validated_data.items():
            setattr(enquiry, field, value)

        enquiry.save()

        return enquiry