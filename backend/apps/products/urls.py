from django.urls import path

from .views import (
    CategoryListCreateView,
    CategoryDetailView,
    ProductDetailView,
    ProductListView,
    ProductCreateView,
    ProductSettingsView,
    InventoryStockAdjustmentView,
    LowStockVariantsView,
    InventoryAlertListView,
    InventoryAlertAcknowledgeView,
    InventoryAlertResolveView,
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
    path("<int:pk>/", ProductDetailView.as_view(), name="product-detail"),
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
]