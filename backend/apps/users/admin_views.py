from rest_framework.generics import ListAPIView, RetrieveAPIView

from django.http import Http404

from apps.users.permissions import IsAdminUser
from apps.common.pagination import StandardResultsSetPagination

from .serializers import AdminCustomerSerializer, AdminCustomerDetailSerializer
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


class AdminCustomerDetailView(RetrieveAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminCustomerDetailSerializer

    def get_object(self):
        customer = UserService.get_admin_customer(
            self.kwargs["pk"]
        )

        if customer is None:
            raise Http404("Customer not found.")

        return customer