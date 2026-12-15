from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

from apps.checkout.models import (
    CheckoutTransaction,
    StockReservation,
)

from .models import (
    Category,
    Product,
    ProductVariant,
    ProductSettings,
)
from .services import ProductService


class InventoryTestSetup:

    def create_inventory_data(self):
        User = get_user_model()

        self.admin = User.objects.create_user(
            email="inventory-admin@example.com",
            password="TestPassword123!",
            full_name="Inventory Administrator",
            role="ADMIN",
            is_staff=True,
        )

        self.customer = User.objects.create_user(
            email="inventory-customer@example.com",
            password="TestPassword123!",
            full_name="Inventory Customer",
        )

        self.category = Category.objects.create(
            name="Food",
        )

        self.product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )

        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Regular",
            price=Decimal("25.00"),
            stock=10,
        )

        self.settings = ProductSettings.get_solo()
        self.settings.low_stock_threshold = 5
        self.settings.save()

    def create_reservation(
        self,
        quantity,
        *,
        expires_at=None,
        status=None,
    ):
        expires_at = expires_at or (
            timezone.now() + timedelta(minutes=30)
        )

        checkout = CheckoutTransaction.objects.create(
            user=self.customer,
            session_id="inventory-test-session",
            status=(
                status
                or CheckoutTransaction.STATUS_PENDING
            ),
            delivery_type="PICKUP",
            delivery_address="",
            subtotal=Decimal("100.00"),
            delivery_fee=Decimal("0.00"),
            total_amount=Decimal("100.00"),
            expires_at=expires_at,
        )

        return StockReservation.objects.create(
            checkout=checkout,
            variant_id=self.variant.pk,
            quantity=quantity,
            expires_at=expires_at,
        )


class InventoryStockAdjustmentTests(
    InventoryTestSetup,
    TestCase,
):

    def setUp(self):
        self.create_inventory_data()

    def test_stock_can_be_increased(self):
        variant = ProductService.adjust_stock(
            self.variant,
            15,
        )

        self.assertEqual(variant.stock, 15)
        self.assertTrue(variant.is_available)

    def test_stock_can_be_set_to_zero_without_reservations(self):
        variant = ProductService.adjust_stock(
            self.variant,
            0,
        )

        self.assertEqual(variant.stock, 0)
        self.assertFalse(variant.is_available)

    def test_stock_cannot_be_reduced_below_active_reservations(self):
        self.create_reservation(4)

        with self.assertRaises(ValidationError):
            ProductService.adjust_stock(
                self.variant,
                3,
            )

        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 10)

    def test_stock_can_be_set_equal_to_reserved_quantity(self):
        self.create_reservation(4)

        variant = ProductService.adjust_stock(
            self.variant,
            4,
        )

        self.assertEqual(variant.stock, 4)

    def test_expired_reservations_do_not_block_stock_adjustment(self):
        self.create_reservation(
            8,
            expires_at=timezone.now() - timedelta(minutes=5),
        )

        variant = ProductService.adjust_stock(
            self.variant,
            0,
        )

        self.assertEqual(variant.stock, 0)

    def test_failed_checkout_reservations_do_not_block_adjustment(self):
        self.create_reservation(
            8,
            status=CheckoutTransaction.STATUS_FAILED,
        )

        variant = ProductService.adjust_stock(
            self.variant,
            0,
        )

        self.assertEqual(variant.stock, 0)

    def test_product_update_cannot_bypass_reservation_protection(self):
        self.create_reservation(6)

        with self.assertRaises(ValidationError):
            ProductService.update_product(
                self.product,
                {
                    "variants": [
                        {
                            "id": self.variant.pk,
                            "stock": 5,
                        }
                    ]
                },
            )

        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 10)


class InventoryLowStockTests(
    InventoryTestSetup,
    TestCase,
):

    def setUp(self):
        self.create_inventory_data()

    def test_low_stock_uses_available_stock_after_reservations(self):
        self.create_reservation(6)

        from django.db.models import (
            F,
            IntegerField,
            OuterRef,
            Q,
            Subquery,
            Sum,
            Value,
        )
        from django.db.models.functions import (
            Coalesce,
            Greatest,
        )
        from django.utils import timezone

        from apps.checkout.models import (
            CheckoutTransaction,
            StockReservation,
        )

        now = timezone.now()

        reserved_quantity = (
            StockReservation.objects
            .filter(
                variant_id=OuterRef("pk"),
                expires_at__gt=now,
                checkout__status=CheckoutTransaction.STATUS_PENDING,
            )
            .values("variant_id")
            .annotate(
                total=Sum("quantity"),
            )
            .values("total")
        )

        variants = (
            ProductVariant.objects
            .annotate(
                reserved_stock=Coalesce(
                    Subquery(
                        reserved_quantity,
                        output_field=IntegerField(),
                    ),
                    Value(0),
                )
            )
            .annotate(
                calculated_available_stock=Greatest(
                    F("stock") - F("reserved_stock"),
                    Value(0),
                )
            )
        )

        variant = variants.get(pk=self.variant.pk)

        self.assertEqual(variant.reserved_stock, 6)
        self.assertEqual(variant.calculated_available_stock, 4)

    def test_fully_reserved_stock_has_zero_available_stock(self):
        self.create_reservation(10)

        from django.db.models import (
            F,
            IntegerField,
            OuterRef,
            Subquery,
            Sum,
            Value,
        )
        from django.db.models.functions import (
            Coalesce,
            Greatest,
        )
        from django.utils import timezone

        now = timezone.now()

        reserved_quantity = (
            StockReservation.objects
            .filter(
                variant_id=OuterRef("pk"),
                expires_at__gt=now,
                checkout__status=CheckoutTransaction.STATUS_PENDING,
            )
            .values("variant_id")
            .annotate(total=Sum("quantity"))
            .values("total")
        )

        variant = (
            ProductVariant.objects
            .annotate(
                reserved_stock=Coalesce(
                    Subquery(
                        reserved_quantity,
                        output_field=IntegerField(),
                    ),
                    Value(0),
                )
            )
            .annotate(
                calculated_available_stock=Greatest(
                    F("stock") - F("reserved_stock"),
                    Value(0),
                )
            )
            .get(pk=self.variant.pk)
        )

        self.assertEqual(variant.calculated_available_stock, 0)


class InventoryAPITests(
    InventoryTestSetup,
    APITestCase,
):

    def setUp(self):
        self.create_inventory_data()

        self.stock_url = reverse(
            "inventory-stock-adjustment",
            kwargs={"pk": self.variant.pk},
        )

        self.low_stock_url = reverse(
            "inventory-low-stock",
        )

        self.settings_url = reverse(
            "inventory-settings",
        )

    def authenticate_as_admin(self):
        self.client.force_authenticate(
            user=self.admin,
        )

    def test_admin_can_adjust_stock(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.stock_url,
            {"stock": 15},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 15)

    def test_admin_cannot_reduce_stock_below_reservations(self):
        self.create_reservation(6)
        self.authenticate_as_admin()

        response = self.client.patch(
            self.stock_url,
            {"stock": 5},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 10)

    def test_customer_cannot_adjust_stock(self):
        self.client.force_authenticate(
            user=self.customer,
        )

        response = self.client.patch(
            self.stock_url,
            {"stock": 15},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_anonymous_user_cannot_adjust_stock(self):
        response = self.client.patch(
            self.stock_url,
            {"stock": 15},
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    def test_admin_can_update_inventory_settings(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.settings_url,
            {"low_stock_threshold": 8},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.settings.refresh_from_db()
        self.assertEqual(
            self.settings.low_stock_threshold,
            8,
        )

    def test_customer_cannot_access_low_stock_report(self):
        self.client.force_authenticate(
            user=self.customer,
        )

        response = self.client.get(
            self.low_stock_url,
        )

        self.assertEqual(response.status_code, 403)

    def test_anonymous_user_cannot_access_low_stock_report(self):
        response = self.client.get(
            self.low_stock_url,
        )

        self.assertEqual(response.status_code, 401)