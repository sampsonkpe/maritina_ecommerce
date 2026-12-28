from django.contrib.auth import get_user_model
from rest_framework import serializers


User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        min_length=6,
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "phone",
            "password",
            "full_name",
        ]

        read_only_fields = [
            "id",
        ]


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "phone",
            "full_name",
            "email_verified",
            "is_staff",
            "is_superuser",
        ]

        read_only_fields = [
            "id",
            "email",
            "email_verified",
            "is_staff",
            "is_superuser",
        ]

    def validate_username(self, value):
        user = self.instance

        if (
            value
            and User.objects.filter(
                username=value
            ).exclude(
                id=user.id
            ).exists()
        ):
            raise serializers.ValidationError(
                "Username already exists."
            )

        return value

    def validate_email(self, value):
        user = self.instance

        if (
            value
            and User.objects.filter(
                email=value
            ).exclude(
                id=user.id
            ).exists()
        ):
            raise serializers.ValidationError(
                "Email already exists."
            )

        return value

    def validate_phone(self, value):
        user = self.instance

        if (
            value
            and User.objects.filter(
                phone=value
            ).exclude(
                id=user.id
            ).exists()
        ):
            raise serializers.ValidationError(
                "Phone number already exists."
            )

        return value


class AdminCustomerSerializer(serializers.ModelSerializer):

    total_orders = serializers.IntegerField(read_only=True)
    completed_orders = serializers.IntegerField(read_only=True)
    cancelled_orders = serializers.IntegerField(read_only=True)
    total_spent = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = User

        fields = [
            "id",
            "username",
            "full_name",
            "email",
            "phone",
            "email_verified",
            "email_verified_at",
            "is_active",
            "created_at",
            "updated_at",
            "total_orders",
            "completed_orders",
            "cancelled_orders",
            "total_spent",
        ]

        read_only_fields = fields


class AdminCustomerPaymentSerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(read_only=True)

    class Meta:
        from apps.payments.models import Payment

        model = Payment
        fields = [
            "id",
            "order_id",
            "reference",
            "refund_reference",
            "amount",
            "payment_method",
            "status",
            "provider",
            "refunded_amount",
            "refunded_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class AdminCustomerDetailSerializer(AdminCustomerSerializer):
    orders = serializers.SerializerMethodField()
    payments = serializers.SerializerMethodField()

    class Meta(AdminCustomerSerializer.Meta):
        fields = AdminCustomerSerializer.Meta.fields + [
            "orders",
            "payments",
        ]

    def get_orders(self, obj):
        from apps.orders.models import Order
        from apps.orders.serializers import OrderDetailSerializer

        orders = (
            Order.objects
            .filter(user=obj)
            .order_by("-created_at")
        )

        return OrderDetailSerializer(
            orders,
            many=True,
            context=self.context,
        ).data

    def get_payments(self, obj):
        from apps.payments.models import Payment

        payments = (
            Payment.objects
            .filter(order__user=obj)
            .select_related("order")
            .order_by("-created_at")
        )

        return AdminCustomerPaymentSerializer(
            payments,
            many=True,
            context=self.context,
        ).data


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(
        write_only=True,
    )

    new_password = serializers.CharField(
        write_only=True,
        min_length=6,
    )

    confirm_password = serializers.CharField(
        write_only=True,
    )

    def validate(self, attrs):
        if (
            attrs["new_password"]
            != attrs["confirm_password"]
        ):
            raise serializers.ValidationError(
                {
                    "confirm_password":
                        "Passwords do not match."
                }
            )

        if (
            attrs["current_password"]
            == attrs["new_password"]
        ):
            raise serializers.ValidationError(
                {
                    "new_password":
                        "New password must be different from your current password."
                }
            )

        return attrs