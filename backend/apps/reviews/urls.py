from django.urls import path

from .views import (
    AllReviewsView,
    ProductReviewsView,
    CreateReviewView,
    AdminReviewsView,
    AdminReviewDetailView,
)

urlpatterns = [
    path("", AllReviewsView.as_view()),
    path("product/<int:product_id>/", ProductReviewsView.as_view()),
    path("create/", CreateReviewView.as_view()),

    path("admin/", AdminReviewsView.as_view()),
    path("admin/<int:review_id>/", AdminReviewDetailView.as_view()),
]