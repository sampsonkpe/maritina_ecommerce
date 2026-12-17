from django.db import transaction

from .models import Cart, CartItem
from apps.products.models import ProductVariant


class CartService:

    # -----------------------------------------------------
    # Availability helpers
    # -----------------------------------------------------

    @staticmethod
    def get_available_stock(variant, cart):
        from apps.checkout.services import CheckoutService

        reserved_quantity = CheckoutService.get_reserved_quantity(
            variant.id,
            exclude_user_id=cart.user_id if cart.user_id else None,
            exclude_session_id=cart.session_id if not cart.user_id else None,
        )

        return max(
            variant.stock - reserved_quantity,
            0,
        )

    @staticmethod
    def validate_variant(variant):
        product = variant.product
        category = product.category

        # Product or category lifecycle restrictions.
        if (
            not product.is_active
            or product.is_archived
            or not category.is_active
            or category.is_archived
        ):
            raise ValueError(
                "This product is currently unavailable. "
                "Please check back later."
            )

        # Individual variant availability.
        if not variant.is_available:
            raise ValueError(
                f"{product.name} ({variant.name}) "
                "is no longer available."
            )

    # -----------------------------------------------------
    # Get or create cart
    # -----------------------------------------------------

    @staticmethod
    def get_or_create_cart(user=None, session_id=None):

        if getattr(user, "is_authenticated", False):
            lookup = {"user": user}
        else:
            if not session_id:
                raise ValueError(
                    "A session ID is required for guest carts."
                )

            lookup = {
                "session_id": session_id,
                "user__isnull": True,
            }

        cart, _ = Cart.objects.get_or_create(**lookup)

        return (
            Cart.objects
            .prefetch_related(
                "items__variant__product",
            )
            .get(id=cart.id)
        )

    # -----------------------------------------------------
    # Add to cart
    # -----------------------------------------------------

    @staticmethod
    @transaction.atomic
    def add_to_cart(cart, variant_id, quantity=1):

        if quantity < 1:
            raise ValueError("Cannot add less than 1.")

        variant = (
            ProductVariant.objects
            .select_for_update()
            .select_related(
                "product",
                "product__category",
            )
            .get(id=variant_id)
        )

        CartService.validate_variant(variant)

        item = (
            CartItem.objects
            .select_for_update()
            .filter(
                cart=cart,
                variant=variant,
            )
            .first()
        )

        current_quantity = item.quantity if item else 0
        new_quantity = current_quantity + quantity

        available_stock = CartService.get_available_stock(
            variant,
            cart,
        )

        if new_quantity > available_stock:
            raise ValueError(
                f"Only {available_stock} units of "
                f"{variant.name} are currently available."
            )

        if item:
            item.quantity = new_quantity
            item.save(update_fields=["quantity"])
        else:
            item = CartItem.objects.create(
                cart=cart,
                variant=variant,
                quantity=quantity,
            )

        return item

    # -----------------------------------------------------
    # Update quantity
    # -----------------------------------------------------

    @staticmethod
    @transaction.atomic
    def update_quantity(cart, variant_id, quantity):

        if quantity <= 0:
            CartItem.objects.filter(
                cart=cart,
                variant_id=variant_id,
            ).delete()

            return None

        variant = (
            ProductVariant.objects
            .select_for_update()
            .select_related(
                "product",
                "product__category",
            )
            .get(id=variant_id)
        )

        CartService.validate_variant(variant)

        item = (
            CartItem.objects
            .select_for_update()
            .get(
                cart=cart,
                variant=variant,
            )
        )

        available_stock = CartService.get_available_stock(
            variant,
            cart,
        )

        if quantity > available_stock:
            raise ValueError(
                f"Only {available_stock} units of "
                f"{variant.name} are currently available."
            )

        item.quantity = quantity
        item.save(update_fields=["quantity"])

        return item

    # -----------------------------------------------------
    # Remove item
    # -----------------------------------------------------

    @staticmethod
    def remove_item(cart, variant_id):
        CartItem.objects.filter(
            cart=cart,
            variant_id=variant_id,
        ).delete()

    # -----------------------------------------------------
    # Clear cart
    # -----------------------------------------------------

    @staticmethod
    def clear_cart(cart):
        cart.items.all().delete()

    # -----------------------------------------------------
    # Merge guest cart
    # -----------------------------------------------------

    @staticmethod
    @transaction.atomic
    def merge_guest_cart(user, session_id):

        if not user.is_authenticated:
            raise ValueError(
                "Authentication is required."
            )

        if not session_id:
            return 0

        guest_cart = (
            Cart.objects
            .select_for_update()
            .filter(
                session_id=session_id,
                user__isnull=True,
            )
            .first()
        )

        if not guest_cart:
            return 0

        user_cart = (
            Cart.objects
            .select_for_update()
            .filter(user=user)
            .first()
        )

        if not user_cart:
            user_cart = Cart.objects.create(user=user)

        guest_items = list(
            guest_cart.items.select_for_update()
        )

        merged_count = 0

        for guest_item in guest_items:

            if guest_item.variant_id is None:
                raise ValueError(
                    "A guest cart item is no longer available."
                )

            variant = (
                ProductVariant.objects
                .select_for_update()
                .select_related(
                    "product",
                    "product__category",
                )
                .get(id=guest_item.variant_id)
            )

            CartService.validate_variant(variant)

            user_item = (
                CartItem.objects
                .select_for_update()
                .filter(
                    cart=user_cart,
                    variant=variant,
                )
                .first()
            )

            current_quantity = (
                user_item.quantity
                if user_item
                else 0
            )

            new_quantity = (
                current_quantity + guest_item.quantity
            )

            available_stock = CartService.get_available_stock(
                variant,
                user_cart,
            )

            if new_quantity > available_stock:
                raise ValueError(
                    f"Only {available_stock} units of "
                    f"{variant.name} are currently available."
                )

            if user_item:
                user_item.quantity = new_quantity
                user_item.save(
                    update_fields=["quantity"],
                )
            else:
                CartItem.objects.create(
                    cart=user_cart,
                    variant=variant,
                    quantity=guest_item.quantity,
                )

            merged_count += 1

        guest_cart.items.all().delete()
        guest_cart.delete()

        return merged_count