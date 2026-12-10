from decimal import Decimal

from django.db.models.deletion import ProtectedError
from django.test import TestCase, override_settings

from rest_framework.exceptions import ValidationError

from .models import Category, Product, ProductImage, ProductVariant
from .services import ProductService, CategoryService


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

    @override_settings(PRODUCT_LOW_STOCK_THRESHOLD=5)
    def test_global_low_stock_threshold(self):
        self.variant.stock = 5
        self.variant.save()

        self.assertTrue(self.variant.is_low_stock)

        self.variant.stock = 6
        self.variant.save()

        self.assertFalse(self.variant.is_low_stock)

    @override_settings(PRODUCT_LOW_STOCK_THRESHOLD=5)
    def test_variant_can_override_global_low_stock_threshold(self):
        self.variant.low_stock_threshold = 10
        self.variant.stock = 8
        self.variant.save()

        self.assertTrue(self.variant.is_low_stock)

        self.variant.stock = 11
        self.variant.save()

        self.assertFalse(self.variant.is_low_stock)

    @override_settings(PRODUCT_LOW_STOCK_THRESHOLD=5)
    def test_variant_uses_global_threshold_when_override_is_null(self):
        self.variant.low_stock_threshold = None
        self.variant.stock = 5
        self.variant.save()

        self.assertEqual(
            self.variant.effective_low_stock_threshold,
            5,
        )
        self.assertTrue(self.variant.is_low_stock)

    @override_settings(PRODUCT_LOW_STOCK_THRESHOLD=5)
    def test_zero_stock_is_not_classified_as_low_stock(self):
        self.variant.stock = 0
        self.variant.save()

        self.assertFalse(self.variant.is_low_stock)
        self.assertFalse(self.variant.is_available)


class ProductServiceTests(TestCase):

    def setUp(self):
        self.category = Category.objects.create(name="Food")

        self.product = Product.objects.create(
            category=self.category,
            name="Jollof Rice",
        )

    def test_create_product_with_active_category(self):
        product = ProductService.create_product({
            "category": self.category,
            "name": "Fried Rice",
        })

        self.assertEqual(product.name, "Fried Rice")
        self.assertEqual(product.category, self.category)

    def test_create_product_without_category_is_rejected(self):
        with self.assertRaises(ValidationError):
            ProductService.create_product({
                "name": "Fried Rice",
            })

    def test_create_product_with_archived_category_is_rejected(self):
        self.category.is_archived = True
        self.category.save()

        with self.assertRaises(ValidationError):
            ProductService.create_product({
                "category": self.category,
                "name": "Fried Rice",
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