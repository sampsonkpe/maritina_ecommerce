from django.urls import path

from .views import (
    CategoryListCreateView,
    CategoryDetailView,
    ProductDetailView,
    ProductListView,
    ProductCreateView,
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
]