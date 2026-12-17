from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q


class Category(models.Model):
    name = models.CharField(max_length=100)

    description = models.TextField(
        blank=True,
        null=True,
    )

    image = models.URLField(
        blank=True,
        null=True,
    )

    is_active = models.BooleanField(
        default=True,
    )

    is_archived = models.BooleanField(
        default=False,
        db_index=True,
    )

    class Meta:
        verbose_name_plural = "Categories"

    def save(self, *args, **kwargs):
        previous = None

        if self.pk:
            previous = type(self).objects.filter(
                pk=self.pk
            ).values(
                "is_active",
                "is_archived",
            ).first()

        if previous:
            archived_changed = (
                self.is_archived != previous["is_archived"]
            )

            active_changed = (
                self.is_active != previous["is_active"]
            )

            if archived_changed and self.is_archived:
                self.is_active = False

            elif active_changed and self.is_active:
                self.is_archived = False

            elif self.is_archived:
                self.is_active = False

            elif self.is_active:
                self.is_archived = False

        else:
            if self.is_archived:
                self.is_active = False
            elif self.is_active:
                self.is_archived = False

        update_fields = kwargs.get("update_fields")

        if update_fields is not None:
            update_fields = set(update_fields)
            update_fields.update({
                "is_active",
                "is_archived",
            })
            kwargs["update_fields"] = update_fields

        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Product(models.Model):
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="products",
    )

    name = models.CharField(max_length=255)

    description = models.TextField(
        blank=True,
        null=True,
    )

    image = models.URLField(
        blank=True,
        null=True,
    )

    is_active = models.BooleanField(
        default=True,
    )

    is_archived = models.BooleanField(
        default=False,
        db_index=True,
    )

    previous_is_active = models.BooleanField(
        null=True,
        blank=True,
        editable=False,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=~Q(
                    is_active=True,
                    is_archived=True,
                ),
                name="product_cannot_be_active_and_archived",
            ),
        ]

    def save(self, *args, **kwargs):
        previous = None

        if self.pk:
            previous = type(self).objects.filter(
                pk=self.pk
            ).values(
                "is_active",
                "is_archived",
                "previous_is_active",
            ).first()

        if previous:
            was_archived = previous["is_archived"]

            # Transition: Active/Inactive -> Archived
            if not was_archived and self.is_archived:
                self.previous_is_active = previous["is_active"]
                self.is_active = False

            # Transition: Archived -> Restored
            elif was_archived and not self.is_archived:
                previous_active_state = previous["previous_is_active"]

                # Unknown historical state defaults to inactive.
                self.is_active = (
                    previous_active_state
                    if previous_active_state is not None
                    else False
                )

                self.previous_is_active = None

            # An archived product cannot be activated directly.
            elif was_archived and self.is_archived and self.is_active:
                raise ValidationError(
                    "An archived product must be restored before activation."
                )

            # Maintain the archived/inactive invariant.
            elif self.is_archived:
                self.is_active = False

        else:
            if self.is_archived:
                self.is_active = False

        update_fields = kwargs.get("update_fields")

        if update_fields is not None:
            update_fields = set(update_fields)
            update_fields.update({
                "is_active",
                "is_archived",
                "previous_is_active",
            })
            kwargs["update_fields"] = update_fields

        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class ProductImage(models.Model):
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="images",
    )

    image = models.URLField()

    is_primary = models.BooleanField(
        default=False,
    )

    is_archived = models.BooleanField(
        default=False,
        db_index=True,
    )

    display_order = models.PositiveIntegerField(
        default=0,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:
        ordering = ["display_order", "id"]

        constraints = [
            models.UniqueConstraint(
                fields=["product"],
                condition=models.Q(
                    is_primary=True,
                    is_archived=False,
                ),
                name="unique_primary_image_per_product",
            ),
        ]

    def save(self, *args, **kwargs):
        if self.is_archived:
            self.is_primary = False

        if self.is_primary:
            ProductImage.objects.filter(
                product=self.product,
                is_primary=True,
                is_archived=False,
            ).exclude(
                pk=self.pk,
            ).update(
                is_primary=False,
            )

        update_fields = kwargs.get("update_fields")

        if update_fields is not None:
            update_fields = set(update_fields)

            if self.is_archived:
                update_fields.add("is_primary")

            kwargs["update_fields"] = update_fields

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.name} image"


class ProductVariant(models.Model):
    DEFAULT_LOW_STOCK_THRESHOLD = 5

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="variants",
    )

    name = models.CharField(max_length=100)

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
    )

    stock = models.PositiveIntegerField(
        default=0,
    )

    # Null means use the global threshold.
    low_stock_threshold = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text=(
            "Leave blank to use the global low-stock threshold."
        ),
    )

    is_available = models.BooleanField(
        default=True,
    )

    class Meta:
        verbose_name_plural = "Product Variants"

    @property
    def effective_low_stock_threshold(self):
        if self.low_stock_threshold is not None:
            return self.low_stock_threshold

        return ProductSettings.get_solo().low_stock_threshold

    @property
    def available_stock(self):
        from apps.checkout.services import CheckoutService

        reserved_stock = CheckoutService.get_reserved_quantity(self.pk)

        return max(self.stock - reserved_stock, 0)

    @property
    def is_low_stock(self):
        available_stock = self.available_stock

        return (
            available_stock > 0
            and available_stock <= self.effective_low_stock_threshold
        )

    def save(self, *args, **kwargs):
        self.is_available = self.stock > 0

        update_fields = kwargs.get("update_fields")

        if update_fields is not None:
            update_fields = set(update_fields)

            if "stock" in update_fields:
                update_fields.add("is_available")

            kwargs["update_fields"] = update_fields

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.name} - {self.name}"


class InventoryAlert(models.Model):
    class AlertType(models.TextChoices):
        LOW_STOCK = "LOW_STOCK", "Low Stock"
        OUT_OF_STOCK = "OUT_OF_STOCK", "Out of Stock"

    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        ACKNOWLEDGED = "ACKNOWLEDGED", "Acknowledged"
        RESOLVED = "RESOLVED", "Resolved"

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.CASCADE,
        related_name="inventory_alerts",
    )

    alert_type = models.CharField(
        max_length=20,
        choices=AlertType.choices,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
        db_index=True,
    )

    stock_at_creation = models.PositiveIntegerField()
    threshold_at_creation = models.PositiveIntegerField()

    created_at = models.DateTimeField(auto_now_add=True)
    acknowledged_at = models.DateTimeField(
        null=True,
        blank=True,
    )
    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["variant", "alert_type"],
                condition=models.Q(
                    status__in=["OPEN", "ACKNOWLEDGED"],
                ),
                name="unique_active_inventory_alert",
            ),
        ]

    def __str__(self):
        return (
            f"{self.get_alert_type_display()} - "
            f"{self.variant}"
        )


class AvailabilitySubscription(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        NOTIFIED = "NOTIFIED", "Notified"
        CANCELLED = "CANCELLED", "Cancelled"

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.CASCADE,
        related_name="availability_subscriptions",
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="availability_subscriptions",
    )

    name = models.CharField(
        max_length=150,
        blank=True,
    )

    email = models.EmailField()

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    notified_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["variant", "email"],
                condition=Q(status="ACTIVE"),
                name="unique_active_availability_subscription",
            ),
        ]

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.email} - {self.variant}"


class ProductEnquiry(models.Model):
    class Status(models.TextChoices):
        NEW = "NEW", "New"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        RESOLVED = "RESOLVED", "Resolved"

    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="enquiries",
    )

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="enquiries",
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="product_enquiries",
    )

    customer_name = models.CharField(max_length=150)

    email = models.EmailField()

    phone = models.CharField(
        max_length=30,
        blank=True,
    )

    message = models.TextField()

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NEW,
        db_index=True,
    )

    admin_notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Enquiry: {self.product.name} - {self.customer_name}"


class ProductSettings(models.Model):
    low_stock_threshold = models.PositiveIntegerField(
        default=5,
        help_text=(
            "Default stock quantity at which a product "
            "variant is considered low in stock."
        ),
    )

    class Meta:
        verbose_name = "Product Settings"
        verbose_name_plural = "Product Settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValidationError(
            "Product settings cannot be deleted."
        )

    @classmethod
    def get_solo(cls):
        settings, _ = cls.objects.get_or_create(pk=1)
        return settings

    def __str__(self):
        return "Product Settings"