from django.urls import path

from .views import (
    CategoryListCreateView,
    CategoryDetailView,
    ProductDetailView,
    ProductListView,
    ProductCreateView,
    ProductLifecycleView,
    ProductSettingsView,
    ProductStorefrontListView,
    InventoryStockAdjustmentView,
    LowStockVariantsView,
    InventoryAlertListView,
    InventoryAlertAcknowledgeView,
    InventoryAlertResolveView,
    ProductImageUploadView,
    ProductImagePrimaryView,
    ProductImageArchiveView,
    ProductImageRestoreView,
    ProductImageReorderView,
    AvailabilitySubscriptionListCreateView,
    AvailabilitySubscriptionDetailView,
    ProductEnquiryListCreateView,
    ProductEnquiryDetailView,
)


urlpatterns = [
    path("", ProductListView.as_view(), name="product-list"),
    path("categories/", CategoryListCreateView.as_view(), name="category-list"),
    path(
        "categories/<int:pk>/",
        CategoryDetailView.as_view(),
        name="category-detail",
    ),
    path("create/", ProductCreateView.as_view(), name="product-create"),
    path(
        "<int:pk>/activate/",
        ProductLifecycleView.as_view(),
        {"action": "activate"},
        name="product-activate",
    ),
    path(
        "<int:pk>/deactivate/",
        ProductLifecycleView.as_view(),
        {"action": "deactivate"},
        name="product-deactivate",
    ),
    path(
        "<int:pk>/archive/",
        ProductLifecycleView.as_view(),
        {"action": "archive"},
        name="product-archive",
    ),
    path(
        "<int:pk>/restore/",
        ProductLifecycleView.as_view(),
        {"action": "restore"},
        name="product-restore",
    ),
    path(
        "storefront/",
        ProductStorefrontListView.as_view(),
        name="product-storefront",
    ),
    path("<int:pk>/", ProductDetailView.as_view(), name="product-detail"),
    path(
        "<int:product_pk>/images/",
        ProductImageUploadView.as_view(),
        name="product-image-upload",
    ),
    path(
        "<int:product_pk>/images/reorder/",
        ProductImageReorderView.as_view(),
        name="product-image-reorder",
    ),
    path(
        "<int:product_pk>/images/<int:image_pk>/primary/",
        ProductImagePrimaryView.as_view(),
        name="product-image-primary",
    ),
    path(
        "<int:product_pk>/images/<int:image_pk>/archive/",
        ProductImageArchiveView.as_view(),
        name="product-image-archive",
    ),
    path(
        "<int:product_pk>/images/<int:image_pk>/restore/",
        ProductImageRestoreView.as_view(),
        name="product-image-restore",
    ),
    path(
        "inventory/settings/",
        ProductSettingsView.as_view(),
        name="inventory-settings",
    ),
    path(
        "inventory/low-stock/",
        LowStockVariantsView.as_view(),
        name="inventory-low-stock",
    ),
    path(
        "inventory/variants/<int:pk>/stock/",
        InventoryStockAdjustmentView.as_view(),
        name="inventory-stock-adjustment",
    ),
    path(
        "inventory/alerts/",
        InventoryAlertListView.as_view(),
        name="inventory-alert-list",
    ),
    path(
        "inventory/alerts/<int:pk>/acknowledge/",
        InventoryAlertAcknowledgeView.as_view(),
        name="inventory-alert-acknowledge",
    ),
    path(
        "inventory/alerts/<int:pk>/resolve/",
        InventoryAlertResolveView.as_view(),
        name="inventory-alert-resolve",
    ),
    path(
        "availability-subscriptions/",
        AvailabilitySubscriptionListCreateView.as_view(),
        name="availability-subscription-list-create",
    ),
    path(
        "availability-subscriptions/<int:pk>/",
        AvailabilitySubscriptionDetailView.as_view(),
        name="availability-subscription-detail",
    ),
    path(
        "enquiries/",
        ProductEnquiryListCreateView.as_view(),
        name="product-enquiry-list-create",
    ),
    path(
        "enquiries/<int:pk>/",
        ProductEnquiryDetailView.as_view(),
        name="product-enquiry-detail",
    ),
]