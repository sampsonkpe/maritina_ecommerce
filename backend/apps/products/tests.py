# apps/products/tests.py

from decimal import Decimal
from unittest.mock import patch

from io import BytesIO
from PIL import Image

from django.core.files.uploadedfile import SimpleUploadedFile

from django.contrib.auth import get_user_model
from django.db.models.deletion import ProtectedError
from django.test import TestCase
from django.urls import reverse

from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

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
from .services import ProductService, CategoryService


# ---------------------------------------------------------------------
# CATEGORY MODEL TESTS
# ---------------------------------------------------------------------

class CategoryModelTests(TestCase):

    def test_category_defaults(self):
        category = Category.objects.create(name="Beverages")

        self.assertTrue(category.is_active)
        self.assertFalse(category.is_archived)

    def test_category_can_be_archived(self):
        category = Category.objects.create(name="Beverages")

        category.is_archived = True
        category.save()
        category.refresh_from_db()

        self.assertTrue(category.is_archived)
        self.assertFalse(category.is_active)

    def test_category_deletion_is_protected_when_products_exist(self):
        category = Category.objects.create(name="Beverages")

        Product.objects.create(
            category=category,
            name="Sobolo",
        )

        with self.assertRaises(ProtectedError):
            category.delete()


# ---------------------------------------------------------------------
# PRODUCT MODEL TESTS
# ---------------------------------------------------------------------

class ProductModelTests(TestCase):

    def setUp(self):
        self.category = Category.objects.create(name="Food")

    def test_product_defaults(self):
        product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )

        self.assertTrue(product.is_active)
        self.assertFalse(product.is_archived)

    def test_product_can_be_deactivated(self):
        product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )

        product.is_active = False
        product.save()
        product.refresh_from_db()

        self.assertFalse(product.is_active)
        self.assertFalse(product.is_archived)

    def test_product_can_be_archived(self):
        product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )

        product.is_archived = True
        product.save()
        product.refresh_from_db()

        self.assertTrue(product.is_archived)
        self.assertFalse(product.is_active)


# ---------------------------------------------------------------------
# PRODUCT IMAGE MODEL TESTS
# ---------------------------------------------------------------------

class ProductImageModelTests(TestCase):

    def setUp(self):
        category = Category.objects.create(name="Food")

        self.product = Product.objects.create(
            category=category,
            name="Jollof Rice",
        )

    def test_image_defaults(self):
        image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-1.jpg",
        )

        self.assertFalse(image.is_primary)
        self.assertFalse(image.is_archived)
        self.assertEqual(image.display_order, 0)

    def test_only_one_active_primary_image_per_product(self):
        first_image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-1.jpg",
            is_primary=True,
        )

        second_image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-2.jpg",
            is_primary=True,
        )

        first_image.refresh_from_db()
        second_image.refresh_from_db()

        self.assertFalse(first_image.is_primary)
        self.assertTrue(second_image.is_primary)

    def test_archiving_primary_image_removes_primary_status(self):
        image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-1.jpg",
            is_primary=True,
        )

        image.is_archived = True
        image.save()
        image.refresh_from_db()

        self.assertTrue(image.is_archived)
        self.assertFalse(image.is_primary)

    def test_archived_image_does_not_remove_other_primary_image(self):
        first_image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-1.jpg",
            is_primary=True,
        )

        second_image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-2.jpg",
            is_primary=True,
        )

        first_image.refresh_from_db()
        first_image.is_archived = True
        first_image.save()

        second_image.refresh_from_db()

        self.assertTrue(first_image.is_archived)
        self.assertFalse(first_image.is_primary)
        self.assertTrue(second_image.is_primary)


# ---------------------------------------------------------------------
# PRODUCT VARIANT MODEL TESTS
# ---------------------------------------------------------------------

class ProductVariantModelTests(TestCase):

    def setUp(self):
        category = Category.objects.create(name="Food")

        product = Product.objects.create(
            category=category,
            name="Jollof Rice",
        )

        self.variant = ProductVariant.objects.create(
            product=product,
            name="Regular",
            price=Decimal("50.00"),
            stock=10,
        )

        self.settings = ProductSettings.get_solo()
        self.settings.low_stock_threshold = 5
        self.settings.save()

    def test_variant_availability_when_stock_is_positive(self):
        self.assertTrue(self.variant.is_available)

    def test_variant_becomes_unavailable_when_stock_is_zero(self):
        self.variant.stock = 0
        self.variant.save()
        self.variant.refresh_from_db()

        self.assertFalse(self.variant.is_available)

    def test_variant_becomes_available_when_stock_is_restored(self):
        self.variant.stock = 0
        self.variant.save()

        self.variant.stock = 5
        self.variant.save()
        self.variant.refresh_from_db()

        self.assertTrue(self.variant.is_available)

    def test_availability_is_updated_when_using_update_fields(self):
        self.variant.stock = 0
        self.variant.save(update_fields={"stock"})
        self.variant.refresh_from_db()

        self.assertEqual(self.variant.stock, 0)
        self.assertFalse(self.variant.is_available)

    def test_global_low_stock_threshold(self):
        self.variant.stock = 5
        self.variant.save()

        self.assertTrue(self.variant.is_low_stock)

        self.variant.stock = 6
        self.variant.save()

        self.assertFalse(self.variant.is_low_stock)

    def test_variant_can_override_global_low_stock_threshold(self):
        self.variant.low_stock_threshold = 10
        self.variant.stock = 8
        self.variant.save()

        self.assertTrue(self.variant.is_low_stock)

        self.variant.stock = 11
        self.variant.save()

        self.assertFalse(self.variant.is_low_stock)

    def test_variant_uses_global_threshold_when_override_is_null(self):
        self.variant.low_stock_threshold = None
        self.variant.stock = 5
        self.variant.save()

        self.assertEqual(
            self.variant.effective_low_stock_threshold,
            5,
        )
        self.assertTrue(self.variant.is_low_stock)

    def test_zero_stock_is_not_classified_as_low_stock(self):
        self.variant.stock = 0
        self.variant.save()

        self.assertFalse(self.variant.is_low_stock)
        self.assertFalse(self.variant.is_available)


# ---------------------------------------------------------------------
# PRODUCT SERVICE TESTS
# ---------------------------------------------------------------------

class ProductServiceTests(TestCase):

    def setUp(self):
        self.category = Category.objects.create(name="Food")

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

    def test_create_product_with_active_category(self):
        product = ProductService.create_product({
            "category": self.category,
            "name": "Fried Rice",
            "variants": [
                {
                    "name": "Regular",
                    "price": Decimal("30.00"),
                    "stock": 10,
                },
            ],
        })

        self.assertEqual(product.name, "Fried Rice")
        self.assertEqual(product.category, self.category)
        self.assertEqual(product.variants.count(), 1)

    def test_create_product_with_multiple_variants(self):
        product = ProductService.create_product({
            "category": self.category,
            "name": "Fried Rice",
            "variants": [
                {
                    "name": "Regular",
                    "price": Decimal("30.00"),
                    "stock": 10,
                },
                {
                    "name": "Large",
                    "price": Decimal("45.00"),
                    "stock": 5,
                },
            ],
        })

        self.assertEqual(product.variants.count(), 2)

    def test_create_product_without_variants_is_rejected(self):
        with self.assertRaises(ValidationError):
            ProductService.create_product({
                "category": self.category,
                "name": "Fried Rice",
            })

    def test_create_product_without_category_is_rejected(self):
        with self.assertRaises(ValidationError):
            ProductService.create_product({
                "name": "Fried Rice",
                "variants": [
                    {
                        "name": "Regular",
                        "price": Decimal("30.00"),
                        "stock": 10,
                    },
                ],
            })

    def test_create_product_with_archived_category_is_rejected(self):
        self.category.is_archived = True
        self.category.save()

        with self.assertRaises(ValidationError):
            ProductService.create_product({
                "category": self.category,
                "name": "Fried Rice",
                "variants": [
                    {
                        "name": "Regular",
                        "price": Decimal("30.00"),
                        "stock": 10,
                    },
                ],
            })

    def test_update_product(self):
        updated_product = ProductService.update_product(
            self.product,
            {"name": "Special Jollof Rice"},
        )

        self.assertEqual(updated_product.name, "Special Jollof Rice")

    def test_product_can_be_archived_through_service(self):
        updated_product = ProductService.update_product(
            self.product,
            {"is_archived": True},
        )

        self.assertTrue(updated_product.is_archived)
        self.assertFalse(updated_product.is_active)

    def test_archived_product_can_be_restored(self):
        self.product.is_archived = True
        self.product.save()

        updated_product = ProductService.update_product(
            self.product,
            {"is_archived": False},
        )

        self.assertFalse(updated_product.is_archived)
        self.assertFalse(updated_product.is_active)

    def test_archived_product_can_remain_in_archived_category(self):
        self.product.is_archived = True
        self.product.save()

        self.category.is_archived = True
        self.category.save()

        updated_product = ProductService.update_product(
            self.product,
            {"description": "Updated description"},
        )

        self.assertTrue(updated_product.is_archived)
        self.assertEqual(
            updated_product.description,
            "Updated description",
        )

    def test_update_product_can_add_variant(self):
        updated_product = ProductService.update_product(
            self.product,
            {
                "variants": [
                    {
                        "name": "Large",
                        "price": Decimal("40.00"),
                        "stock": 8,
                    },
                ],
            },
        )

        self.assertEqual(updated_product.variants.count(), 2)

    def test_update_product_can_update_existing_variant(self):
        ProductService.update_product(
            self.product,
            {
                "variants": [
                    {
                        "id": self.variant.id,
                        "price": Decimal("30.00"),
                        "stock": 5,
                    },
                ],
            },
        )

        self.variant.refresh_from_db()

        self.assertEqual(self.variant.price, Decimal("30.00"))
        self.assertEqual(self.variant.stock, 5)

    def test_update_product_preserves_omitted_variants(self):
        ProductVariant.objects.create(
            product=self.product,
            name="Large",
            price=Decimal("40.00"),
            stock=5,
        )

        ProductService.update_product(
            self.product,
            {
                "variants": [
                    {
                        "id": self.variant.id,
                        "stock": 8,
                    },
                ],
            },
        )

        self.assertEqual(self.product.variants.count(), 2)

    def test_update_product_rejects_variant_from_another_product(self):
        other_product = Product.objects.create(
            category=self.category,
            name="Other Product",
        )

        other_variant = ProductVariant.objects.create(
            product=other_product,
            name="Regular",
            price=Decimal("20.00"),
            stock=10,
        )

        with self.assertRaises(ValidationError):
            ProductService.update_product(
                self.product,
                {
                    "variants": [
                        {
                            "id": other_variant.id,
                            "stock": 5,
                        },
                    ],
                },
            )

    def test_update_product_rejects_duplicate_variant_ids(self):
        with self.assertRaises(ValidationError):
            ProductService.update_product(
                self.product,
                {
                    "variants": [
                        {
                            "id": self.variant.id,
                            "stock": 5,
                        },
                        {
                            "id": self.variant.id,
                            "stock": 8,
                        },
                    ],
                },
            )

    def test_update_product_with_empty_variants_preserves_existing_variants(self):
        ProductService.update_product(
            self.product,
            {"variants": []},
        )

        self.assertEqual(self.product.variants.count(), 1)


# ---------------------------------------------------------------------
# CATEGORY SERVICE TESTS
# ---------------------------------------------------------------------

class CategoryServiceTests(TestCase):

    def setUp(self):
        self.category = Category.objects.create(name="Beverages")

    def test_create_category(self):
        category = CategoryService.create_category({
            "name": "Snacks",
        })

        self.assertEqual(category.name, "Snacks")
        self.assertTrue(category.is_active)
        self.assertFalse(category.is_archived)

    def test_update_category(self):
        category = CategoryService.update_category(
            self.category,
            {"name": "Drinks"},
        )

        self.assertEqual(category.name, "Drinks")

    def test_category_cannot_be_archived_with_unarchived_products(self):
        Product.objects.create(
            category=self.category,
            name="Sobolo",
        )

        with self.assertRaises(ValidationError):
            CategoryService.update_category(
                self.category,
                {"is_archived": True},
            )

    def test_category_can_be_archived_after_all_products_are_archived(self):
        product = Product.objects.create(
            category=self.category,
            name="Sobolo",
        )

        product.is_archived = True
        product.save()

        category = CategoryService.update_category(
            self.category,
            {"is_archived": True},
        )

        self.assertTrue(category.is_archived)
        self.assertFalse(category.is_active)


# ---------------------------------------------------------------------
# PRODUCT API TESTS
# ---------------------------------------------------------------------

class ProductAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.admin = User.objects.create_user(
            email="admin@example.com",
            password="TestPassword123!",
            full_name="Test Administrator",
            role="ADMIN",
            is_staff=True,
        )

        self.customer = User.objects.create_user(
            email="customer@example.com",
            password="TestPassword123!",
            full_name="Test Customer",
        )

        self.category = Category.objects.create(name="Food")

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

        self.product_list_url = reverse("product-list")
        self.product_create_url = reverse("product-create")
        self.category_list_url = reverse("category-list")

    def authenticate_as_admin(self):
        self.client.force_authenticate(user=self.admin)

    def authenticate_as_customer(self):
        self.client.force_authenticate(user=self.customer)

    def get_product_names(self, response):
        products = response.data.get("results", response.data)

        return [product["name"] for product in products]

    # Public product access

    def test_public_users_can_view_active_products(self):
        response = self.client.get(self.product_list_url)

        self.assertEqual(response.status_code, 200)
        self.assertIn(
            "Jollof Rice",
            self.get_product_names(response),
        )

    def test_public_users_cannot_view_inactive_products(self):
        self.product.is_active = False
        self.product.save()

        response = self.client.get(self.product_list_url)

        self.assertEqual(response.status_code, 200)
        self.assertNotIn(
            "Jollof Rice",
            self.get_product_names(response),
        )

    def test_public_users_cannot_view_archived_products(self):
        self.product.is_archived = True
        self.product.save()

        response = self.client.get(self.product_list_url)

        self.assertEqual(response.status_code, 200)
        self.assertNotIn(
            "Jollof Rice",
            self.get_product_names(response),
        )

    def test_public_users_cannot_retrieve_archived_product_detail(self):
        self.product.is_archived = True
        self.product.save()

        response = self.client.get(
            reverse("product-detail", kwargs={"pk": self.product.pk})
        )

        self.assertEqual(response.status_code, 404)

    def test_public_users_cannot_retrieve_inactive_product_detail(self):
        self.product.is_active = False
        self.product.save()

        response = self.client.get(
            reverse("product-detail", kwargs={"pk": self.product.pk})
        )

        self.assertEqual(response.status_code, 404)

    # Admin product access

    def test_admin_can_view_archived_products(self):
        self.product.is_archived = True
        self.product.save()

        self.authenticate_as_admin()

        response = self.client.get(self.product_list_url)

        self.assertEqual(response.status_code, 200)
        self.assertIn(
            "Jollof Rice",
            self.get_product_names(response),
        )

    def test_admin_can_retrieve_archived_product_detail(self):
        self.product.is_archived = True
        self.product.save()

        self.authenticate_as_admin()

        response = self.client.get(
            reverse("product-detail", kwargs={"pk": self.product.pk})
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["name"], "Jollof Rice")

    def test_admin_can_create_product(self):
        self.authenticate_as_admin()

        response = self.client.post(
            self.product_create_url,
            {
                "category": self.category.pk,
                "name": "Fried Rice",
                "description": "Freshly prepared fried rice.",
                "variants": [
                    {
                        "name": "Regular",
                        "price": "25.00",
                        "stock": 10,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["name"], "Fried Rice")
        self.assertEqual(len(response.data["variants"]), 1)

        self.assertTrue(
            Product.objects.filter(name="Fried Rice").exists()
        )

    def test_admin_cannot_create_product_without_variants(self):
        self.authenticate_as_admin()

        response = self.client.post(
            self.product_create_url,
            {
                "category": self.category.pk,
                "name": "Fried Rice",
                "description": "Freshly prepared fried rice.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("variants", response.data)

    def test_admin_can_create_product_with_multiple_variants(self):
        self.authenticate_as_admin()

        response = self.client.post(
            self.product_create_url,
            {
                "category": self.category.pk,
                "name": "Waakye",
                "description": "Freshly prepared waakye.",
                "variants": [
                    {
                        "name": "Regular",
                        "price": "25.00",
                        "stock": 10,
                    },
                    {
                        "name": "Large",
                        "price": "40.00",
                        "stock": 5,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data["variants"]), 2)

    def test_admin_can_update_product(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {"name": "Special Jollof Rice"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.product.refresh_from_db()

        self.assertEqual(self.product.name, "Special Jollof Rice")

    # Variant management API

    def test_admin_can_add_variant_to_existing_product(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {
                "variants": [
                    {
                        "name": "Large",
                        "price": "40.00",
                        "stock": 8,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["variants"]), 2)

    def test_admin_can_update_existing_variant(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {
                "variants": [
                    {
                        "id": self.variant.id,
                        "price": "30.00",
                        "stock": 3,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.variant.refresh_from_db()

        self.assertEqual(self.variant.price, Decimal("30.00"))
        self.assertEqual(self.variant.stock, 3)
        self.assertTrue(self.variant.is_available)
        self.assertTrue(self.variant.is_low_stock)

    def test_admin_cannot_update_variant_belonging_to_another_product(self):
        self.authenticate_as_admin()

        other_product = Product.objects.create(
            category=self.category,
            name="Other Product",
        )

        other_variant = ProductVariant.objects.create(
            product=other_product,
            name="Regular",
            price=Decimal("20.00"),
            stock=10,
        )

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {
                "variants": [
                    {
                        "id": other_variant.id,
                        "stock": 5,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_admin_can_update_product_without_submitting_variants(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {"name": "Updated Product Name"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["variants"]), 1)

    def test_admin_can_update_variant_stock_to_zero(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {
                "variants": [
                    {
                        "id": self.variant.id,
                        "stock": 0,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.variant.refresh_from_db()

        self.assertEqual(self.variant.stock, 0)
        self.assertFalse(self.variant.is_available)

    def test_admin_can_update_variant_low_stock_threshold(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {
                "variants": [
                    {
                        "id": self.variant.id,
                        "low_stock_threshold": 15,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.variant.refresh_from_db()

        self.assertEqual(self.variant.low_stock_threshold, 15)

    def test_admin_cannot_submit_duplicate_variant_ids(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {
                "variants": [
                    {
                        "id": self.variant.id,
                        "stock": 5,
                    },
                    {
                        "id": self.variant.id,
                        "stock": 8,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    # Category access

    def test_public_users_can_only_view_active_categories(self):
        archived_category = Category.objects.create(
            name="Archived Category",
            is_archived=True,
        )

        inactive_category = Category.objects.create(
            name="Inactive Category",
            is_active=False,
        )

        response = self.client.get(self.category_list_url)

        self.assertEqual(response.status_code, 200)

        category_ids = [category["id"] for category in response.data]

        self.assertIn(self.category.pk, category_ids)
        self.assertNotIn(archived_category.pk, category_ids)
        self.assertNotIn(inactive_category.pk, category_ids)

    def test_admin_can_view_all_categories(self):
        archived_category = Category.objects.create(
            name="Archived Category",
            is_archived=True,
        )

        self.authenticate_as_admin()

        response = self.client.get(self.category_list_url)

        self.assertEqual(response.status_code, 200)

        category_ids = [category["id"] for category in response.data]

        self.assertIn(self.category.pk, category_ids)
        self.assertIn(archived_category.pk, category_ids)

    def test_admin_can_create_category(self):
        self.authenticate_as_admin()

        response = self.client.post(
            self.category_list_url,
            {"name": "Beverages"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            Category.objects.filter(name="Beverages").exists()
        )

    def test_category_cannot_be_archived_while_unarchived_products_exist(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("category-detail", kwargs={"pk": self.category.pk}),
            {"is_archived": True},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.category.refresh_from_db()

        self.assertFalse(self.category.is_archived)

    def test_category_can_be_archived_after_products_are_archived(self):
        self.product.is_archived = True
        self.product.save()

        self.authenticate_as_admin()

        response = self.client.patch(
            reverse("category-detail", kwargs={"pk": self.category.pk}),
            {"is_archived": True},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.category.refresh_from_db()

        self.assertTrue(self.category.is_archived)
        self.assertFalse(self.category.is_active)

    # Permission checks

    def test_anonymous_users_cannot_create_products(self):
        response = self.client.post(
            self.product_create_url,
            {
                "category": self.category.pk,
                "name": "Fried Rice",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    def test_customers_cannot_create_products(self):
        self.authenticate_as_customer()

        response = self.client.post(
            self.product_create_url,
            {
                "category": self.category.pk,
                "name": "Fried Rice",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_customers_cannot_update_products(self):
        self.authenticate_as_customer()

        response = self.client.patch(
            reverse("product-detail", kwargs={"pk": self.product.pk}),
            {"name": "Unauthorised Update"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_customers_cannot_create_categories(self):
        self.authenticate_as_customer()

        response = self.client.post(
            self.category_list_url,
            {"name": "Snacks"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_customers_cannot_access_category_detail(self):
        self.authenticate_as_customer()

        response = self.client.get(
            reverse("category-detail", kwargs={"pk": self.category.pk})
        )

        self.assertEqual(response.status_code, 403)

# ---------------------------------------------------------------------
# INVENTORY API TESTS
# ---------------------------------------------------------------------

class InventoryAPITests(APITestCase):

    def setUp(self):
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

        self.category = Category.objects.create(name="Food")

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

        self.stock_url = reverse(
            "inventory-stock-adjustment",
            kwargs={"pk": self.variant.pk},
        )
        self.low_stock_url = reverse("inventory-low-stock")
        self.settings_url = reverse("inventory-settings")

    def authenticate_as_admin(self):
        self.client.force_authenticate(user=self.admin)

    def authenticate_as_customer(self):
        self.client.force_authenticate(user=self.customer)

    # Stock adjustments

    def test_admin_can_adjust_variant_stock(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.stock_url,
            {"stock": 15},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 15)
        self.assertTrue(self.variant.is_available)

    def test_admin_can_set_stock_to_zero(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.stock_url,
            {"stock": 0},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 0)
        self.assertFalse(self.variant.is_available)

    def test_admin_can_restore_stock(self):
        self.variant.stock = 0
        self.variant.save()
        self.authenticate_as_admin()

        response = self.client.patch(
            self.stock_url,
            {"stock": 8},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 8)
        self.assertTrue(self.variant.is_available)

    def test_stock_adjustment_rejects_negative_stock(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.stock_url,
            {"stock": -1},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 10)

    def test_stock_adjustment_requires_stock_value(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.stock_url,
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    # Inventory settings

    def test_admin_can_view_inventory_settings(self):
        self.authenticate_as_admin()

        response = self.client.get(self.settings_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["low_stock_threshold"], 5)

    def test_admin_can_update_global_low_stock_threshold(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.settings_url,
            {"low_stock_threshold": 8},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.settings.refresh_from_db()
        self.assertEqual(self.settings.low_stock_threshold, 8)

    def test_inventory_settings_reject_negative_threshold(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.settings_url,
            {"low_stock_threshold": -1},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.settings.refresh_from_db()
        self.assertEqual(self.settings.low_stock_threshold, 5)

    # Low-stock report

    def test_low_stock_endpoint_returns_variants_at_global_threshold(self):
        self.variant.stock = 5
        self.variant.save()
        self.authenticate_as_admin()

        response = self.client.get(self.low_stock_url)

        self.assertEqual(response.status_code, 200)
        results = response.data.get("results", response.data)
        variant_ids = [item["id"] for item in results]
        self.assertIn(self.variant.id, variant_ids)

    def test_low_stock_endpoint_excludes_variants_above_threshold(self):
        self.variant.stock = 6
        self.variant.save()
        self.authenticate_as_admin()

        response = self.client.get(self.low_stock_url)

        self.assertEqual(response.status_code, 200)
        results = response.data.get("results", response.data)
        variant_ids = [item["id"] for item in results]
        self.assertNotIn(self.variant.id, variant_ids)

    def test_low_stock_endpoint_excludes_zero_stock_variants(self):
        self.variant.stock = 0
        self.variant.save()
        self.authenticate_as_admin()

        response = self.client.get(self.low_stock_url)

        self.assertEqual(response.status_code, 200)
        results = response.data.get("results", response.data)
        variant_ids = [item["id"] for item in results]
        self.assertNotIn(self.variant.id, variant_ids)

    def test_low_stock_endpoint_respects_variant_threshold_override(self):
        self.variant.low_stock_threshold = 10
        self.variant.stock = 8
        self.variant.save()
        self.authenticate_as_admin()

        response = self.client.get(self.low_stock_url)

        self.assertEqual(response.status_code, 200)
        results = response.data.get("results", response.data)
        variant_ids = [item["id"] for item in results]
        self.assertIn(self.variant.id, variant_ids)

    def test_low_stock_endpoint_uses_global_threshold_when_override_is_null(self):
        self.variant.low_stock_threshold = None
        self.variant.stock = 5
        self.variant.save()
        self.authenticate_as_admin()

        response = self.client.get(self.low_stock_url)

        self.assertEqual(response.status_code, 200)
        results = response.data.get("results", response.data)
        variant_ids = [item["id"] for item in results]
        self.assertIn(self.variant.id, variant_ids)

    # Permissions

    def test_anonymous_users_cannot_adjust_stock(self):
        response = self.client.patch(
            self.stock_url,
            {"stock": 5},
            format="json",
        )

        self.assertEqual(response.status_code, 401)

    def test_customers_cannot_adjust_stock(self):
        self.authenticate_as_customer()

        response = self.client.patch(
            self.stock_url,
            {"stock": 5},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_customers_cannot_access_inventory_settings(self):
        self.authenticate_as_customer()

        response = self.client.get(self.settings_url)

        self.assertEqual(response.status_code, 403)

    def test_customers_cannot_update_inventory_settings(self):
        self.authenticate_as_customer()

        response = self.client.patch(
            self.settings_url,
            {"low_stock_threshold": 8},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_customers_cannot_access_low_stock_report(self):
        self.authenticate_as_customer()

        response = self.client.get(self.low_stock_url)

        self.assertEqual(response.status_code, 403)

    def test_anonymous_users_cannot_access_low_stock_report(self):
        response = self.client.get(self.low_stock_url)

        self.assertEqual(response.status_code, 401)

# ---------------------------------------------------------------------
# PRODUCT IMAGE API TESTS
# ---------------------------------------------------------------------

class ProductImageAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.admin = User.objects.create_user(
            email="image-admin@example.com",
            password="TestPassword123!",
            full_name="Image Administrator",
            role="ADMIN",
            is_staff=True,
        )

        self.customer = User.objects.create_user(
            email="image-customer@example.com",
            password="TestPassword123!",
            full_name="Image Customer",
        )

        self.category = Category.objects.create(name="Food")
        self.product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )

        self.first_image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-1.jpg",
            is_primary=True,
            display_order=0,
        )
        self.second_image = ProductImage.objects.create(
            product=self.product,
            image="https://example.com/image-2.jpg",
            display_order=1,
        )

        self.upload_url = reverse(
            "product-image-upload",
            kwargs={"product_pk": self.product.pk},
        )
        self.reorder_url = reverse(
            "product-image-reorder",
            kwargs={"product_pk": self.product.pk},
        )

    def authenticate_as_admin(self):
        self.client.force_authenticate(user=self.admin)

    def authenticate_as_customer(self):
        self.client.force_authenticate(user=self.customer)

    def image_url(self, image, action):
        return reverse(
            f"product-image-{action}",
            kwargs={
                "product_pk": self.product.pk,
                "image_pk": image.pk,
            },
        )

    def test_admin_can_upload_product_image(self):
        self.authenticate_as_admin()

        image_buffer = BytesIO()
        Image.new("RGB", (1, 1), color="white").save(
            image_buffer,
            format="PNG",
        )
        image_buffer.seek(0)

        upload = SimpleUploadedFile(
            "product.png",
            image_buffer.getvalue(),
            content_type="image/png",
        )

        with patch(
            "apps.products.services.configure_cloudinary"
        ), patch(
            "apps.products.services.uploader.upload",
            return_value={
                "secure_url": "https://res.cloudinary.com/test/product.png"
            },
        ):
            response = self.client.post(
                self.upload_url,
                {
                    "image": upload,
                    "display_order": 2,
                },
                format="multipart",
            )

        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(
            ProductImage.objects.filter(
                product=self.product,
                image="https://res.cloudinary.com/test/product.png",
            ).exists()
        )

    def test_customer_cannot_upload_product_image(self):
        self.authenticate_as_customer()

        response = self.client.post(
            self.upload_url,
            {},
            format="multipart",
        )

        self.assertEqual(response.status_code, 403)

    def test_anonymous_user_cannot_upload_product_image(self):
        response = self.client.post(
            self.upload_url,
            {},
            format="multipart",
        )

        self.assertEqual(response.status_code, 401)

    def test_admin_can_change_primary_image(self):
        self.authenticate_as_admin()

        response = self.client.post(
            self.image_url(self.second_image, "primary")
        )

        self.assertEqual(response.status_code, 200)

        self.first_image.refresh_from_db()
        self.second_image.refresh_from_db()

        self.assertFalse(self.first_image.is_primary)
        self.assertTrue(self.second_image.is_primary)

    def test_archiving_primary_image_selects_replacement(self):
        self.authenticate_as_admin()

        response = self.client.post(
            self.image_url(self.first_image, "archive")
        )

        self.assertEqual(response.status_code, 200)

        self.first_image.refresh_from_db()
        self.second_image.refresh_from_db()

        self.assertTrue(self.first_image.is_archived)
        self.assertFalse(self.first_image.is_primary)
        self.assertTrue(self.second_image.is_primary)

    def test_admin_can_restore_archived_image(self):
        self.first_image.is_archived = True
        self.first_image.is_primary = False
        self.first_image.save()

        self.authenticate_as_admin()

        response = self.client.post(
            self.image_url(self.first_image, "restore")
        )

        self.assertEqual(response.status_code, 200)

        self.first_image.refresh_from_db()
        self.assertFalse(self.first_image.is_archived)

    def test_admin_can_reorder_product_images(self):
        self.authenticate_as_admin()

        response = self.client.patch(
            self.reorder_url,
            {
                "images": [
                    {
                        "id": self.second_image.pk,
                        "display_order": 0,
                    },
                    {
                        "id": self.first_image.pk,
                        "display_order": 1,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.first_image.refresh_from_db()
        self.second_image.refresh_from_db()

        self.assertEqual(self.second_image.display_order, 0)
        self.assertEqual(self.first_image.display_order, 1)

    def test_reorder_rejects_image_from_another_product(self):
        other_product = Product.objects.create(
            category=self.category,
            name="Fried Rice",
        )
        other_image = ProductImage.objects.create(
            product=other_product,
            image="https://example.com/other-image.jpg",
        )

        self.authenticate_as_admin()

        response = self.client.patch(
            self.reorder_url,
            {
                "images": [
                    {
                        "id": other_image.pk,
                        "display_order": 0,
                    },
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)


# ---------------------------------------------------------------------
# AVAILABILITY SUBSCRIPTION API TESTS
# ---------------------------------------------------------------------

class AvailabilitySubscriptionAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.admin = User.objects.create_user(
            email="subscription-admin@example.com",
            password="TestPassword123!",
            full_name="Subscription Administrator",
            role="ADMIN",
            is_staff=True,
        )

        self.customer = User.objects.create_user(
            email="subscription-customer@example.com",
            password="TestPassword123!",
            full_name="Subscription Customer",
        )

        self.category = Category.objects.create(name="Food")
        self.product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Regular",
            price=Decimal("25.00"),
            stock=0,
        )

        self.list_url = reverse("availability-subscription-list-create")

    def authenticate_as_admin(self):
        self.client.force_authenticate(user=self.admin)

    def authenticate_as_customer(self):
        self.client.force_authenticate(user=self.customer)

    def test_guest_can_subscribe_to_out_of_stock_variant(self):
        response = self.client.post(
            self.list_url,
            {
                "variant": self.variant.pk,
                "name": "Guest Customer",
                "email": "guest@example.com",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            AvailabilitySubscription.objects.filter(
                variant=self.variant,
                email="guest@example.com",
                status=AvailabilitySubscription.Status.ACTIVE,
            ).exists()
        )

    def test_subscription_rejects_variant_that_is_in_stock(self):
        self.variant.stock = 5
        self.variant.save()

        response = self.client.post(
            self.list_url,
            {
                "variant": self.variant.pk,
                "email": "customer@example.com",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_subscription_normalises_email_and_prevents_active_duplicates(self):
        first_response = self.client.post(
            self.list_url,
            {
                "variant": self.variant.pk,
                "email": " CUSTOMER@EXAMPLE.COM ",
            },
            format="json",
        )
        second_response = self.client.post(
            self.list_url,
            {
                "variant": self.variant.pk,
                "email": "customer@example.com",
            },
            format="json",
        )

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 201)
        self.assertEqual(
            AvailabilitySubscription.objects.filter(
                variant=self.variant,
                email="customer@example.com",
                status=AvailabilitySubscription.Status.ACTIVE,
            ).count(),
            1,
        )

    def test_subscription_rejects_archived_product(self):
        self.product.is_archived = True
        self.product.save()

        response = self.client.post(
            self.list_url,
            {
                "variant": self.variant.pk,
                "email": "customer@example.com",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_admin_can_list_availability_subscriptions(self):
        AvailabilitySubscription.objects.create(
            variant=self.variant,
            email="customer@example.com",
        )
        self.authenticate_as_admin()

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 200)

    def test_customer_cannot_list_availability_subscriptions(self):
        self.authenticate_as_customer()

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 403)

    def test_admin_can_update_subscription_status(self):
        subscription = AvailabilitySubscription.objects.create(
            variant=self.variant,
            email="customer@example.com",
        )
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse(
                "availability-subscription-detail",
                kwargs={"pk": subscription.pk},
            ),
            {"status": AvailabilitySubscription.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        subscription.refresh_from_db()
        self.assertEqual(
            subscription.status,
            AvailabilitySubscription.Status.CANCELLED,
        )

    def test_customer_cannot_update_subscription_status(self):
        subscription = AvailabilitySubscription.objects.create(
            variant=self.variant,
            email="customer@example.com",
        )
        self.authenticate_as_customer()

        response = self.client.patch(
            reverse(
                "availability-subscription-detail",
                kwargs={"pk": subscription.pk},
            ),
            {"status": AvailabilitySubscription.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(response.status_code, 403)


# ---------------------------------------------------------------------
# PRODUCT ENQUIRY API TESTS
# ---------------------------------------------------------------------

class ProductEnquiryAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.admin = User.objects.create_user(
            email="enquiry-admin@example.com",
            password="TestPassword123!",
            full_name="Enquiry Administrator",
            role="ADMIN",
            is_staff=True,
        )

        self.customer = User.objects.create_user(
            email="enquiry-customer@example.com",
            password="TestPassword123!",
            full_name="Enquiry Customer",
        )

        self.category = Category.objects.create(name="Food")
        self.product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Regular",
            price=Decimal("25.00"),
            stock=0,
        )

        self.list_url = reverse("product-enquiry-list-create")

    def authenticate_as_admin(self):
        self.client.force_authenticate(user=self.admin)

    def authenticate_as_customer(self):
        self.client.force_authenticate(user=self.customer)

    def enquiry_payload(self, **overrides):
        payload = {
            "product": self.product.pk,
            "variant": self.variant.pk,
            "customer_name": "Test Customer",
            "email": "customer@example.com",
            "phone": "+233200000000",
            "message": "Please let me know when this is available.",
        }
        payload.update(overrides)
        return payload

    def test_guest_can_submit_enquiry_for_out_of_stock_product(self):
        response = self.client.post(
            self.list_url,
            self.enquiry_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            ProductEnquiry.objects.filter(
                product=self.product,
                variant=self.variant,
                email="customer@example.com",
            ).exists()
        )

    def test_enquiry_rejects_available_variant(self):
        self.variant.stock = 5
        self.variant.save()

        response = self.client.post(
            self.list_url,
            self.enquiry_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_enquiry_rejects_variant_from_another_product(self):
        other_product = Product.objects.create(
            category=self.category,
            name="Fried Rice",
        )
        other_variant = ProductVariant.objects.create(
            product=other_product,
            name="Regular",
            price=Decimal("20.00"),
            stock=0,
        )

        response = self.client.post(
            self.list_url,
            self.enquiry_payload(variant=other_variant.pk),
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_enquiry_rejects_archived_product(self):
        self.product.is_archived = True
        self.product.save()

        response = self.client.post(
            self.list_url,
            self.enquiry_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    def test_admin_can_list_product_enquiries(self):
        ProductEnquiry.objects.create(
            product=self.product,
            variant=self.variant,
            customer_name="Test Customer",
            email="customer@example.com",
            phone="+233200000000",
            message="Please let me know when this is available.",
        )
        self.authenticate_as_admin()

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 200)

    def test_customer_cannot_list_product_enquiries(self):
        self.authenticate_as_customer()

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 403)

    def test_admin_can_update_enquiry_admin_notes(self):
        enquiry = ProductEnquiry.objects.create(
            product=self.product,
            variant=self.variant,
            customer_name="Test Customer",
            email="customer@example.com",
            phone="+233200000000",
            message="Please let me know when this is available.",
        )
        self.authenticate_as_admin()

        response = self.client.patch(
            reverse(
                "product-enquiry-detail",
                kwargs={"pk": enquiry.pk},
            ),
            {"admin_notes": "Customer contacted."},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        enquiry.refresh_from_db()
        self.assertEqual(enquiry.admin_notes, "Customer contacted.")

    def test_customer_cannot_update_product_enquiry(self):
        enquiry = ProductEnquiry.objects.create(
            product=self.product,
            variant=self.variant,
            customer_name="Test Customer",
            email="customer@example.com",
            phone="+233200000000",
            message="Please let me know when this is available.",
        )
        self.authenticate_as_customer()

        response = self.client.patch(
            reverse(
                "product-enquiry-detail",
                kwargs={"pk": enquiry.pk},
            ),
            {"admin_notes": "Unauthorised update."},
            format="json",
        )

        self.assertEqual(response.status_code, 403)


# ---------------------------------------------------------------------
# INVENTORY ALERT API TESTS
# ---------------------------------------------------------------------

class InventoryAlertAPITests(APITestCase):

    def setUp(self):
        User = get_user_model()

        self.admin = User.objects.create_user(
            email="alert-admin@example.com",
            password="TestPassword123!",
            full_name="Alert Administrator",
            role="ADMIN",
            is_staff=True,
        )

        self.customer = User.objects.create_user(
            email="alert-customer@example.com",
            password="TestPassword123!",
            full_name="Alert Customer",
        )

        self.category = Category.objects.create(name="Food")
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

        self.alert = InventoryAlert.objects.create(
            variant=self.variant,
            alert_type=InventoryAlert.AlertType.LOW_STOCK,
            status=InventoryAlert.Status.OPEN,
            stock_at_creation=3,
            threshold_at_creation=5,
        )

        self.list_url = reverse("inventory-alert-list")
        self.acknowledge_url = reverse(
            "inventory-alert-acknowledge",
            kwargs={"pk": self.alert.pk},
        )
        self.resolve_url = reverse(
            "inventory-alert-resolve",
            kwargs={"pk": self.alert.pk},
        )

    def authenticate_as_admin(self):
        self.client.force_authenticate(user=self.admin)

    def authenticate_as_customer(self):
        self.client.force_authenticate(user=self.customer)

    def test_admin_can_list_inventory_alerts(self):
        self.authenticate_as_admin()

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 200)

    def test_admin_can_acknowledge_inventory_alert(self):
        self.authenticate_as_admin()

        response = self.client.post(self.acknowledge_url)

        self.assertEqual(response.status_code, 200)
        self.alert.refresh_from_db()
        self.assertEqual(
            self.alert.status,
            InventoryAlert.Status.ACKNOWLEDGED,
        )
        self.assertIsNotNone(self.alert.acknowledged_at)

    def test_admin_can_resolve_inventory_alert(self):
        self.authenticate_as_admin()

        response = self.client.post(self.resolve_url)

        self.assertEqual(response.status_code, 200)
        self.alert.refresh_from_db()
        self.assertEqual(
            self.alert.status,
            InventoryAlert.Status.RESOLVED,
        )
        self.assertIsNotNone(self.alert.resolved_at)

    def test_resolved_alert_cannot_be_acknowledged(self):
        self.alert.status = InventoryAlert.Status.RESOLVED
        self.alert.save()
        self.authenticate_as_admin()

        response = self.client.post(self.acknowledge_url)

        self.assertEqual(response.status_code, 400)

    def test_customer_cannot_access_inventory_alerts(self):
        self.authenticate_as_customer()

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 403)

    def test_anonymous_user_cannot_access_inventory_alerts(self):
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, 401)