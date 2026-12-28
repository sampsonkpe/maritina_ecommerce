from django.db import transaction
from django.http import Http404

from rest_framework import status
from rest_framework.generics import (
    ListAPIView,
    CreateAPIView,
    RetrieveUpdateAPIView,
)
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.users.models import User
from apps.users.permissions import IsAdminUser
from apps.common.pagination import StandardResultsSetPagination

from .serializers import (
    AdminCustomerSerializer,
    AdminCustomerCreateSerializer,
    AdminCustomerDetailSerializer,
    AdminCustomerUpdateSerializer,
)
from .services import UserService


class AdminCustomersView(ListAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminCustomerSerializer
    pagination_class = StandardResultsSetPagination

    def get_queryset(self):
        params = self.request.query_params

        active = params.get("active")
        email_verified = params.get("email_verified")

        def parse_boolean(value):
            if value is None:
                return None

            value = value.lower()

            if value in {"true", "1"}:
                return True

            if value in {"false", "0"}:
                return False

            return None

        return UserService.list_admin_customers(
            search=params.get("search"),
            active=parse_boolean(active),
            email_verified=parse_boolean(email_verified),
            ordering=params.get("ordering", "-created_at"),
        )


class AdminCustomerCreateView(CreateAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminCustomerCreateSerializer


class AdminCustomerDetailView(RetrieveUpdateAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminCustomerDetailSerializer

    def get_queryset(self):
        return User.objects.filter(role="CUSTOMER")

    def get_serializer_class(self):
        if self.request.method in ["PUT", "PATCH"]:
            return AdminCustomerUpdateSerializer

        return AdminCustomerDetailSerializer


class AdminCustomerBulkStatusView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request):
        customer_ids = request.data.get("customer_ids")
        is_active = request.data.get("is_active")

        if not isinstance(customer_ids, list) or not customer_ids:
            return Response(
                {"detail": "Provide a non-empty list of customer IDs."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            not all(
                isinstance(customer_id, int)
                and not isinstance(customer_id, bool)
                and customer_id > 0
                for customer_id in customer_ids
            )
            or len(customer_ids) != len(set(customer_ids))
        ):
            return Response(
                {
                    "detail": (
                        "Customer IDs must be unique positive integers."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(is_active, bool):
            return Response(
                {"detail": "is_active must be true or false."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            customers = User.objects.filter(
                id__in=customer_ids,
                role="CUSTOMER",
            )

            if customers.count() != len(customer_ids):
                return Response(
                    {
                        "detail": (
                            "One or more customers do not exist "
                            "or cannot be managed."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            updated_count = customers.update(
                is_active=is_active
            )

        return Response(
            {
                "detail": (
                    "Customers activated successfully."
                    if is_active
                    else "Customers deactivated successfully."
                ),
                "updated_count": updated_count,
                "is_active": is_active,
            },
            status=status.HTTP_200_OK,
        )