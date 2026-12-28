from django.core.exceptions import ValidationError
from django.db.models import Q

from rest_framework import status
from rest_framework.generics import (
    ListAPIView,
    RetrieveAPIView,
)
from rest_framework.views import APIView
from rest_framework.response import Response

from apps.common.pagination import StandardResultsSetPagination
from apps.users.permissions import IsAdminUser

from .models import Order
from .serializers import (
    OrderSerializer,
    AdminGuestOrderSerializer,
)
from .services import OrderService

from apps.common.constants import STATUS_CANCELLED


def get_guest_orders_queryset():
    """
    Return guest-originated orders, including orders
    subsequently claimed by registered customers.
    """

    return (
        Order.objects
        .filter(
            Q(user__isnull=True)
            | Q(guest_full_name__isnull=False)
            | Q(guest_email__isnull=False)
            | Q(guest_phone__isnull=False)
        )
        .select_related(
            "user",
            "address",
        )
        .prefetch_related(
            "items",
            "status_history",
            "payments",
        )
        .distinct()
    )


class AdminOrdersView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        orders = OrderService.list_admin_orders(
            status_filter=request.query_params.get("status"),
            payment_status_filter=request.query_params.get(
                "payment_status"
            ),
            delivery_filter=request.query_params.get(
                "delivery_type"
            ),
            search=request.query_params.get("search"),
        )

        serializer = OrderSerializer(
            orders,
            many=True,
        )

        return Response(serializer.data)


class UpdateOrderStatusView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, order_id):
        try:
            order = OrderService.update_order_status(
                order_id=order_id,
                new_status=request.data.get("status"),
                updated_by=request.user,
            )

            return Response(
                {
                    "message": "Order status updated.",
                    "status": order.status,
                },
                status=status.HTTP_200_OK,
            )

        except Order.DoesNotExist:
            return Response(
                {"error": "Order not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        except (ValueError, ValidationError) as error:
            message = (
                error.messages[0]
                if isinstance(error, ValidationError)
                and error.messages
                else str(error)
            )

            return Response(
                {"error": message},
                status=status.HTTP_400_BAD_REQUEST,
            )


class AdminCancelOrderView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, order_id):
        try:
            order = OrderService.admin_cancel_order(
                order_id=order_id,
                updated_by=request.user,
            )

            if order.status == STATUS_CANCELLED:
                return Response(
                    {
                        "message": "Order cancelled successfully.",
                        "status": order.status,
                        "payment_status": order.payment_status,
                    },
                    status=status.HTTP_200_OK,
                )

            return Response(
                {
                    "message": (
                        "Refund initiated. Order cancellation "
                        "is pending confirmation."
                    ),
                    "status": order.status,
                    "payment_status": order.payment_status,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        except Order.DoesNotExist:
            return Response(
                {"error": "Order not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        except ValidationError as error:
            return Response(
                {
                    "error": (
                        error.messages[0]
                        if error.messages
                        else "Unable to process the cancellation."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except ValueError as error:
            return Response(
                {"error": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )


class AdminGuestOrdersView(ListAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminGuestOrderSerializer
    pagination_class = StandardResultsSetPagination

    def get_queryset(self):
        params = self.request.query_params

        queryset = get_guest_orders_queryset()

        search = params.get("search")

        if search:
            search_query = (
                Q(guest_full_name__icontains=search)
                | Q(guest_email__icontains=search)
                | Q(guest_phone__icontains=search)
                | Q(user__full_name__icontains=search)
                | Q(user__email__icontains=search)
                | Q(user__phone__icontains=search)
            )

            if search.isdigit():
                search_query |= Q(id=int(search))

            queryset = queryset.filter(search_query)

        order_status = params.get("status")

        if order_status:
            queryset = queryset.filter(status=order_status)

        payment_status = params.get("payment_status")

        if payment_status:
            queryset = queryset.filter(
                payment_status=payment_status
            )

        claimed = params.get("claimed")

        if claimed is not None:
            claimed = claimed.lower()

            if claimed in {"true", "1"}:
                queryset = queryset.filter(
                    user__isnull=False
                )

            elif claimed in {"false", "0"}:
                queryset = queryset.filter(
                    user__isnull=True
                )

        allowed_ordering = {
            "created_at",
            "-created_at",
            "total_amount",
            "-total_amount",
        }

        ordering = params.get(
            "ordering",
            "-created_at",
        )

        if ordering not in allowed_ordering:
            ordering = "-created_at"

        return queryset.order_by(ordering, "-id")


class AdminGuestOrderDetailView(RetrieveAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminGuestOrderSerializer

    def get_queryset(self):
        return get_guest_orders_queryset()