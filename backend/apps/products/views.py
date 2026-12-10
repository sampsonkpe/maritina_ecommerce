from django.db.models import Prefetch, F, Q, IntegerField, OuterRef, Subquery, Sum, Value
from django.db.models.functions import Coalesce, Greatest
from django.utils import timezone
from django.shortcuts import get_object_or_404

from django_filters.rest_framework import DjangoFilterBackend

from rest_framework import status
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.users.permissions import IsAdminUser
from apps.common.pagination import StandardResultsSetPagination
from apps.checkout.models import CheckoutTransaction, StockReservation

from .models import Product, Category, ProductImage, ProductSettings, ProductVariant, InventoryAlert
from .serializers import ProductSerializer, CategorySerializer, ProductSettingsSerializer, ProductVariantSerializer, InventoryStockAdjustmentSerializer, InventoryAlertSerializer
from .services import ProductService, CategoryService, InventoryAlertService


def is_admin_user(user):
    return user.is_authenticated and user.is_staff


def get_product_queryset(include_archived_images=False):
    image_queryset = ProductImage.objects.all()

    if not include_archived_images:
        image_queryset = image_queryset.filter(is_archived=False)

    return (
        Product.objects
        .select_related("category")
        .prefetch_related(
            "variants",
            Prefetch("images", queryset=image_queryset),
        )
    )


class CategoryListCreateView(APIView):

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]

        return [IsAdminUser()]

    def get(self, request):
        categories = Category.objects.all()

        if not is_admin_user(request.user):
            categories = categories.filter(
                is_active=True,
                is_archived=False,
            )

        return Response(
            CategorySerializer(categories, many=True).data
        )

    def post(self, request):
        serializer = CategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        category = CategoryService.create_category(
            serializer.validated_data
        )

        return Response(
            CategorySerializer(category).data,
            status=status.HTTP_201_CREATED,
        )


class CategoryDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get_object(self, pk):
        return get_object_or_404(Category, pk=pk)

    def get(self, request, pk):
        category = self.get_object(pk)

        return Response(
            CategorySerializer(category).data
        )

    def put(self, request, pk):
        return self.update(request, pk, partial=False)

    def patch(self, request, pk):
        return self.update(request, pk, partial=True)

    def update(self, request, pk, partial):
        category = self.get_object(pk)

        serializer = CategorySerializer(
            category,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)

        category = CategoryService.update_category(
            category,
            serializer.validated_data,
        )

        return Response(
            CategorySerializer(category).data
        )


class ProductListView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProductSerializer
    pagination_class = StandardResultsSetPagination

    ordering = ["-created_at", "-id"]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "category",
        "is_active",
        "is_archived",
    ]

    search_fields = [
        "name",
        "description",
    ]

    ordering_fields = [
        "created_at",
        "name",
    ]

    def get_queryset(self):
        queryset = get_product_queryset(
            include_archived_images=is_admin_user(
                self.request.user
            )
        )

        if not is_admin_user(self.request.user):
            queryset = queryset.filter(
                is_active=True,
                is_archived=False,
                category__is_active=True,
                category__is_archived=False,
            )

        return queryset


class ProductCreateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        serializer = ProductSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        product = ProductService.create_product(
            serializer.validated_data
        )

        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_201_CREATED,
        )


class ProductDetailView(APIView):

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]

        return [IsAdminUser()]

    def get_queryset(self):
        queryset = get_product_queryset(
            include_archived_images=is_admin_user(
                self.request.user
            )
        )

        if not is_admin_user(self.request.user):
            queryset = queryset.filter(
                is_active=True,
                is_archived=False,
                category__is_active=True,
                category__is_archived=False,
            )

        return queryset

    def get_object(self, pk):
        return get_object_or_404(
            self.get_queryset(),
            pk=pk,
        )

    def get(self, request, pk):
        product = self.get_object(pk)

        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_200_OK,
        )

    def put(self, request, pk):
        return self.update(request, pk, partial=False)

    def patch(self, request, pk):
        return self.update(request, pk, partial=True)

    def update(self, request, pk, partial):
        product = self.get_object(pk)

        serializer = ProductSerializer(
            product,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)

        product = ProductService.update_product(
            product,
            serializer.validated_data,
        )

        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_200_OK,
        )

class ProductSettingsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        settings = ProductSettings.get_solo()

        return Response(
            ProductSettingsSerializer(settings).data
        )

    def patch(self, request):
        settings = ProductSettings.get_solo()
        previous_threshold = settings.low_stock_threshold

        serializer = ProductSettingsSerializer(
            settings,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        settings = serializer.save()

        if settings.low_stock_threshold != previous_threshold:
            variants = ProductVariant.objects.all().iterator()

            for variant in variants:
                InventoryAlertService.sync_variant_alerts(variant)

        return Response(
            ProductSettingsSerializer(settings).data,
        )

class InventoryStockAdjustmentView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        variant = get_object_or_404(ProductVariant, pk=pk)

        serializer = InventoryStockAdjustmentSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        variant = ProductService.adjust_stock(
            variant,
            serializer.validated_data["stock"],
        )

        return Response(
            ProductVariantSerializer(variant).data,
            status=status.HTTP_200_OK,
        )

class LowStockVariantsView(ListAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = ProductVariantSerializer
    pagination_class = StandardResultsSetPagination

    def get_queryset(self):
        global_threshold = ProductSettings.get_solo().low_stock_threshold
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

        return (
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
                available_stock=Greatest(
                    F("stock") - F("reserved_stock"),
                    Value(0),
                )
            )
            .filter(available_stock__gt=0)
            .filter(
                Q(
                    low_stock_threshold__isnull=True,
                    available_stock__lte=global_threshold,
                )
                | Q(
                    low_stock_threshold__isnull=False,
                    available_stock__lte=F("low_stock_threshold"),
                )
            )
            .select_related("product", "product__category")
            .order_by("available_stock", "product__name", "name")
        )


class InventoryAlertListView(ListAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = InventoryAlertSerializer
    pagination_class = StandardResultsSetPagination

    def get_queryset(self):
        queryset = InventoryAlert.objects.select_related(
            "variant",
            "variant__product",
        )

        alert_status = self.request.query_params.get("status")
        alert_type = self.request.query_params.get("type")

        if alert_status:
            queryset = queryset.filter(status=alert_status.upper())

        if alert_type:
            queryset = queryset.filter(alert_type=alert_type.upper())

        return queryset.order_by("-created_at")


class InventoryAlertAcknowledgeView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        alert = get_object_or_404(InventoryAlert, pk=pk)

        alert = InventoryAlertService.acknowledge_alert(alert)

        return Response(
            InventoryAlertSerializer(alert).data,
            status=status.HTTP_200_OK,
        )


class InventoryAlertResolveView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        alert = get_object_or_404(InventoryAlert, pk=pk)

        alert = InventoryAlertService.resolve_alert(alert)

        return Response(
            InventoryAlertSerializer(alert).data,
            status=status.HTTP_200_OK,
        )