# backend/apps/products/views.py

from django.db.models import (
    Prefetch,
    F,
    Q,
    IntegerField,
    OuterRef,
    Subquery,
    Sum,
    Value,
)
from django.db.models.functions import Coalesce, Greatest
from django.utils import timezone
from django.shortcuts import get_object_or_404

from django_filters.rest_framework import DjangoFilterBackend

from rest_framework import status
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.users.permissions import IsAdminUser
from apps.common.pagination import StandardResultsSetPagination
from apps.checkout.models import CheckoutTransaction, StockReservation

from .models import (
    Product,
    Category,
    ProductImage,
    ProductSettings,
    ProductVariant,
    InventoryAlert,
    AvailabilitySubscription,
    ProductEnquiry,
)
from .serializers import (
    ProductSerializer,
    CategorySerializer,
    ProductImageSerializer,
    ProductImageUploadSerializer,
    ProductImageReorderSerializer,
    ProductSettingsSerializer,
    ProductVariantSerializer,
    InventoryStockAdjustmentSerializer,
    InventoryAlertSerializer,
    AvailabilitySubscriptionCreateSerializer,
    AvailabilitySubscriptionSerializer,
    AvailabilitySubscriptionStatusSerializer,
    ProductEnquiryCreateSerializer,
    ProductEnquirySerializer,
)
from .services import (
    ProductService,
    CategoryService,
    InventoryAlertService,
    ProductImageService,
    AvailabilitySubscriptionService,
    ProductEnquiryService,
)


# ==========================================================
# HELPERS
# ==========================================================

def is_admin_user(user):
    return user.is_authenticated and user.is_staff


def get_variant_queryset():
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
            calculated_available_stock=Greatest(
                F("stock") - F("reserved_stock"),
                Value(0),
            )
        )
    )


def get_product_queryset(include_archived_images=False):
    image_queryset = ProductImage.objects.all()

    if not include_archived_images:
        image_queryset = image_queryset.filter(is_archived=False)

    return (
        Product.objects
        .select_related("category")
        .prefetch_related(
            Prefetch(
                "variants",
                queryset=get_variant_queryset(),
            ),
            Prefetch(
                "images",
                queryset=image_queryset,
            ),
        )
    )


# ==========================================================
# CATEGORIES
# ==========================================================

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


# ==========================================================
# PUBLIC PRODUCT LISTING
# ==========================================================

class ProductListView(ListAPIView):
    """
    Public product listing.

    Only active products belonging to active categories
    are visible through this endpoint.

    Administrators use the separate catalogue endpoints
    to manage all product lifecycle states.
    """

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
        return get_product_queryset(
            include_archived_images=False,
        ).filter(
            is_active=True,
            is_archived=False,
            category__is_active=True,
            category__is_archived=False,
        )


class ProductStorefrontListView(ProductListView):
    """
    Dedicated storefront listing.

    Returns the same active, non-archived products
    available through the public product listing.
    """
    pass


# ==========================================================
# ADMIN PRODUCT CREATION
# ==========================================================

class ProductCreateView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request):
        serializer = ProductSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        product = ProductService.create_product(
            serializer.validated_data
        )

        product = get_product_queryset(
            include_archived_images=True,
        ).get(pk=product.pk)

        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_201_CREATED,
        )


# ==========================================================
# SHARED STOREFRONT PRODUCT DETAIL
# ==========================================================

class ProductDetailView(APIView):
    """
    Shared storefront product detail.

    Customers and administrators can retrieve the same
    active, non-archived products.

    Product editing is handled through the admin catalogue
    endpoints instead.
    """

    permission_classes = [AllowAny]

    def get_object(self, pk):
        queryset = get_product_queryset(
            include_archived_images=False,
        ).filter(
            is_active=True,
            is_archived=False,
            category__is_active=True,
            category__is_archived=False,
        )

        return get_object_or_404(
            queryset,
            pk=pk,
        )

    def get(self, request, pk):
        product = self.get_object(pk)

        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_200_OK,
        )


# ==========================================================
# ADMIN CATALOGUE
# ==========================================================

class ProductCatalogueListView(ProductListView):
    """
    Admin-only catalogue listing.

    Includes active, inactive and archived products,
    together with archived product images.
    """

    permission_classes = [IsAdminUser]

    filterset_fields = [
        "category",
        "is_active",
        "is_archived",
    ]

    def get_queryset(self):
        return get_product_queryset(
            include_archived_images=True,
        ).order_by(
            "-created_at",
            "-id",
        )


class ProductCatalogueDetailView(APIView):
    """
    Admin-only product retrieval and editing.

    Allows administrators to manage products regardless
    of their lifecycle status.
    """

    permission_classes = [IsAdminUser]

    def get_object(self, pk):
        return get_object_or_404(
            Product,
            pk=pk,
        )

    def get_product(self, pk):
        return get_product_queryset(
            include_archived_images=True,
        ).get(pk=pk)

    def get(self, request, pk):
        product = self.get_product(pk)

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

        product = self.get_product(product.pk)

        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_200_OK,
        )


# ==========================================================
# PRODUCT LIFECYCLE
# ==========================================================

class ProductLifecycleView(APIView):
    permission_classes = [IsAdminUser]

    lifecycle_operations = {
        "activate": ProductService.activate_product,
        "deactivate": ProductService.deactivate_product,
        "archive": ProductService.archive_product,
        "restore": ProductService.restore_product,
    }

    def post(self, request, pk, action):
        operation = self.lifecycle_operations.get(action)

        if operation is None:
            return Response(
                {"detail": "Invalid product lifecycle operation."},
                status=status.HTTP_404_NOT_FOUND,
            )

        product = get_object_or_404(Product, pk=pk)
        product = operation(product)

        product = get_product_queryset(
            include_archived_images=True,
        ).get(pk=product.pk)

        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_200_OK,
        )


# ==========================================================
# PRODUCT SETTINGS
# ==========================================================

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
            variants = ProductVariant.objects.filter(
                low_stock_threshold__isnull=True,
            ).iterator()

            for variant in variants:
                InventoryAlertService.sync_variant_alerts(variant)

        return Response(
            ProductSettingsSerializer(settings).data,
        )


# ==========================================================
# INVENTORY STOCK
# ==========================================================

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

        variant = get_variant_queryset().get(pk=variant.pk)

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

        return (
            get_variant_queryset()
            .filter(calculated_available_stock__gt=0)
            .filter(
                Q(
                    low_stock_threshold__isnull=True,
                    calculated_available_stock__lte=global_threshold,
                )
                | Q(
                    low_stock_threshold__isnull=False,
                    calculated_available_stock__lte=F("low_stock_threshold"),
                )
            )
            .select_related("product", "product__category")
            .order_by(
                "calculated_available_stock",
                "product__name",
                "name",
            )
        )


# ==========================================================
# INVENTORY ALERTS
# ==========================================================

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


# ==========================================================
# PRODUCT IMAGES
# ==========================================================

class ProductImageUploadView(APIView):
    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, product_pk):
        product = get_object_or_404(Product, pk=product_pk)

        serializer = ProductImageUploadSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        image = ProductImageService.upload_image(
            product=product,
            **serializer.validated_data,
        )

        return Response(
            ProductImageSerializer(image).data,
            status=status.HTTP_201_CREATED,
        )


class ProductImagePrimaryView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, product_pk, image_pk):
        product = get_object_or_404(Product, pk=product_pk)

        image = get_object_or_404(
            ProductImage,
            pk=image_pk,
            product=product,
        )

        image = ProductImageService.set_primary(
            product,
            image,
        )

        return Response(
            ProductImageSerializer(image).data,
            status=status.HTTP_200_OK,
        )


class ProductImageArchiveView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, product_pk, image_pk):
        product = get_object_or_404(Product, pk=product_pk)

        image = get_object_or_404(
            ProductImage,
            pk=image_pk,
            product=product,
        )

        image = ProductImageService.archive_image(
            product,
            image,
        )

        return Response(
            ProductImageSerializer(image).data,
            status=status.HTTP_200_OK,
        )


class ProductImageRestoreView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, product_pk, image_pk):
        product = get_object_or_404(Product, pk=product_pk)

        image = get_object_or_404(
            ProductImage,
            pk=image_pk,
            product=product,
        )

        image = ProductImageService.restore_image(
            product,
            image,
        )

        return Response(
            ProductImageSerializer(image).data,
            status=status.HTTP_200_OK,
        )


class ProductImageReorderView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, product_pk):
        product = get_object_or_404(Product, pk=product_pk)

        serializer = ProductImageReorderSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        images = ProductImageService.reorder_images(
            product,
            serializer.validated_data["images"],
        )

        return Response(
            ProductImageSerializer(images, many=True).data,
            status=status.HTTP_200_OK,
        )


# ==========================================================
# AVAILABILITY SUBSCRIPTIONS
# ==========================================================

class AvailabilitySubscriptionListCreateView(APIView):

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAdminUser()]

        return [AllowAny()]

    def get(self, request):
        subscriptions = AvailabilitySubscription.objects.select_related(
            "variant",
            "variant__product",
        ).order_by("-created_at")

        subscription_status = request.query_params.get("status")

        if subscription_status:
            subscriptions = subscriptions.filter(
                status=subscription_status.upper(),
            )

        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(subscriptions, request)

        serializer = AvailabilitySubscriptionSerializer(
            page,
            many=True,
        )

        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        serializer = AvailabilitySubscriptionCreateSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        subscription = AvailabilitySubscriptionService.create_subscription(
            **serializer.validated_data,
            user=(
                request.user
                if request.user.is_authenticated
                else None
            ),
        )

        return Response(
            AvailabilitySubscriptionSerializer(subscription).data,
            status=status.HTTP_201_CREATED,
        )


class AvailabilitySubscriptionDetailView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        subscription = get_object_or_404(
            AvailabilitySubscription,
            pk=pk,
        )

        serializer = AvailabilitySubscriptionStatusSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        subscription = (
            AvailabilitySubscriptionService.update_subscription_status(
                subscription,
                serializer.validated_data["status"],
            )
        )

        return Response(
            AvailabilitySubscriptionSerializer(subscription).data,
            status=status.HTTP_200_OK,
        )


# ==========================================================
# PRODUCT ENQUIRIES
# ==========================================================

class ProductEnquiryListCreateView(APIView):

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAdminUser()]

        return [AllowAny()]

    def get(self, request):
        enquiries = ProductEnquiry.objects.select_related(
            "product",
            "variant",
            "user",
        ).order_by("-created_at")

        enquiry_status = request.query_params.get("status")

        if enquiry_status:
            enquiries = enquiries.filter(
                status=enquiry_status.upper(),
            )

        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(enquiries, request)

        serializer = ProductEnquirySerializer(
            page,
            many=True,
        )

        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        serializer = ProductEnquiryCreateSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        enquiry = ProductEnquiryService.create_enquiry(
            serializer.validated_data,
            user=(
                request.user
                if request.user.is_authenticated
                else None
            ),
        )

        return Response(
            ProductEnquirySerializer(enquiry).data,
            status=status.HTTP_201_CREATED,
        )


class ProductEnquiryDetailView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        enquiry = get_object_or_404(ProductEnquiry, pk=pk)

        serializer = ProductEnquirySerializer(
            enquiry,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)

        enquiry = ProductEnquiryService.update_enquiry(
            enquiry,
            serializer.validated_data,
        )

        return Response(
            ProductEnquirySerializer(enquiry).data,
            status=status.HTTP_200_OK,
        )