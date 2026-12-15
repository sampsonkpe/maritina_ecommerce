from django.contrib import admin
from django.core.exceptions import ValidationError

import cloudinary
import cloudinary.uploader

from maritina_ecommerce.cloudinary_config import configure_cloudinary

from .forms import CategoryAdminForm, ProductImageAdminForm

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


# ---------------------------------------------------------------------------
# Category
# ---------------------------------------------------------------------------

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    form = CategoryAdminForm

    list_display = [
        "name",
        "is_active",
        "is_archived",
    ]

    list_filter = [
        "is_active",
        "is_archived",
    ]

    search_fields = [
        "name",
    ]

    class Media:
        js = ("products/admin/product_lifecycle.js",)

    def save_model(self, request, obj, form, change):
        uploaded_file = form.cleaned_data.get("image_upload")

        if uploaded_file:
            configure_cloudinary()

            try:
                result = cloudinary.uploader.upload(
                    uploaded_file,
                    folder="kahwe/categories",
                    resource_type="image",
                    transformation=[
                        {
                            "width": 800,
                            "height": 1120,
                            "crop": "fill",
                            "gravity": "auto",
                        }
                    ],
                )

                obj.image = result["secure_url"]

            except Exception as error:
                raise ValidationError(
                    f"Cloudinary upload failed: {error}"
                )

        super().save_model(
            request,
            obj,
            form,
            change,
        )


# ---------------------------------------------------------------------------
# Product inlines
# ---------------------------------------------------------------------------

class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1

    fields = [
        "image",
        "is_primary",
        "is_archived",
        "display_order",
    ]


# ---------------------------------------------------------------------------
# Product
# ---------------------------------------------------------------------------

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = [
        "name",
        "category",
        "is_active",
        "is_archived",
        "created_at",
    ]

    list_filter = [
        "category",
        "is_active",
        "is_archived",
    ]

    search_fields = [
        "name",
        "description",
    ]

    inlines = [
        ProductVariantInline,
        ProductImageInline,
    ]

    class Media:
        js = ("products/admin/product_lifecycle.js",)


# ---------------------------------------------------------------------------
# Product Variant
# ---------------------------------------------------------------------------

@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    list_display = [
        "product",
        "name",
        "price",
        "stock",
        "low_stock_threshold",
        "effective_low_stock_threshold",
        "is_available",
        "is_low_stock",
    ]

    list_filter = [
        "is_available",
        "product",
    ]

    search_fields = [
        "product__name",
        "name",
    ]


# ---------------------------------------------------------------------------
# Product Image
# ---------------------------------------------------------------------------

@admin.register(ProductImage)
class ProductImageAdmin(admin.ModelAdmin):
    form = ProductImageAdminForm

    list_display = [
        "product",
        "is_primary",
        "is_archived",
        "display_order",
        "created_at",
    ]

    list_filter = [
        "is_primary",
        "is_archived",
        "product",
    ]

    search_fields = [
        "product__name",
    ]

    ordering = [
        "product",
        "display_order",
        "id",
    ]

    def save_model(self, request, obj, form, change):
        uploaded_file = form.cleaned_data.get("image_upload")

        if uploaded_file:
            configure_cloudinary()

            try:
                result = cloudinary.uploader.upload(
                    uploaded_file,
                    folder="kahwe/products",
                    resource_type="image",
                )

                obj.image = result["secure_url"]

            except Exception as error:
                raise ValidationError(
                    f"Cloudinary upload failed: {error}"
                )

        elif not obj.image:
            raise ValidationError(
                "Please upload an image."
            )

        if obj.is_primary and not obj.is_archived:
            ProductImage.objects.filter(
                product=obj.product,
                is_primary=True,
                is_archived=False,
            ).exclude(
                pk=obj.pk,
            ).update(
                is_primary=False,
            )

        super().save_model(
            request,
            obj,
            form,
            change,
        )


# ---------------------------------------------------------------------------
# Inventory Alerts
# ---------------------------------------------------------------------------

@admin.register(InventoryAlert)
class InventoryAlertAdmin(admin.ModelAdmin):
    list_display = [
        "variant",
        "alert_type",
        "status",
        "stock_at_creation",
        "threshold_at_creation",
        "created_at",
        "acknowledged_at",
        "resolved_at",
    ]

    list_filter = [
        "alert_type",
        "status",
        "created_at",
    ]

    search_fields = [
        "variant__name",
        "variant__product__name",
    ]

    readonly_fields = [
        "variant",
        "alert_type",
        "stock_at_creation",
        "threshold_at_creation",
        "created_at",
        "acknowledged_at",
        "resolved_at",
    ]

    ordering = [
        "-created_at",
    ]


# ---------------------------------------------------------------------------
# Availability Subscriptions
# ---------------------------------------------------------------------------

@admin.register(AvailabilitySubscription)
class AvailabilitySubscriptionAdmin(admin.ModelAdmin):
    list_display = [
        "variant",
        "email",
        "name",
        "status",
        "created_at",
        "notified_at",
    ]

    list_filter = [
        "status",
        "created_at",
    ]

    search_fields = [
        "email",
        "name",
        "variant__name",
        "variant__product__name",
    ]

    readonly_fields = [
        "variant",
        "user",
        "name",
        "email",
        "created_at",
        "notified_at",
    ]

    ordering = [
        "-created_at",
    ]


# ---------------------------------------------------------------------------
# Product Enquiries
# ---------------------------------------------------------------------------

@admin.register(ProductEnquiry)
class ProductEnquiryAdmin(admin.ModelAdmin):
    list_display = [
        "customer_name",
        "product",
        "variant",
        "email",
        "status",
        "created_at",
    ]

    list_filter = [
        "status",
        "created_at",
    ]

    search_fields = [
        "customer_name",
        "email",
        "product__name",
        "message",
    ]

    readonly_fields = [
        "product",
        "variant",
        "user",
        "customer_name",
        "email",
        "phone",
        "message",
        "created_at",
        "updated_at",
    ]

    ordering = [
        "-created_at",
    ]


# ---------------------------------------------------------------------------
# Product Settings
# ---------------------------------------------------------------------------

@admin.register(ProductSettings)
class ProductSettingsAdmin(admin.ModelAdmin):
    list_display = [
        "low_stock_threshold",
    ]

    def has_add_permission(self, request):
        return not ProductSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False