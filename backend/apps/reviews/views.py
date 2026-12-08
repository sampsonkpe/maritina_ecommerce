from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)
from apps.users.permissions import IsAdminUser
from django.shortcuts import get_object_or_404

from .models import Review
from .serializers import (
    ReviewSerializer,
    ReviewCreateSerializer,
    AdminReviewSerializer,
)
from .services import ReviewService


class AllReviewsView(APIView):

    permission_classes = [AllowAny]

    def get(self, request):

        reviews = ReviewService.list_public_reviews()

        serializer = ReviewSerializer(
            reviews,
            many=True,
        )

        return Response(serializer.data)

    
class ProductReviewsView(APIView):

    permission_classes = [AllowAny]

    def get(self, request, product_id):

        reviews = ReviewService.list_product_reviews(
            product_id
        )

        serializer = ReviewSerializer(
            reviews,
            many=True,
        )

        return Response(serializer.data)


class CreateReviewView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        serializer = ReviewCreateSerializer(
            data=request.data
        )

        serializer.is_valid(
            raise_exception=True
        )

        product = serializer.validated_data[
            "product"
        ]

        variant = serializer.validated_data[
            "variant"
        ]

        try:
            review = ReviewService.create_review(
                user=request.user,
                product=product,
                variant=variant,
                rating=serializer.validated_data[
                    "rating"
                ],
                comment=serializer.validated_data[
                    "comment"
                ],
            )

        except ValueError as error:
            return Response(
                {"error": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            ReviewSerializer(review).data,
            status=status.HTTP_201_CREATED,
        )

class AdminReviewsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        reviews = ReviewService.list_admin_reviews()

        serializer = AdminReviewSerializer(
            reviews,
            many=True,
        )

        return Response(serializer.data)


class AdminReviewDetailView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, review_id):
        review = get_object_or_404(
            Review,
            id=review_id,
        )

        is_visible = request.data.get("is_visible")

        if not isinstance(is_visible, bool):
            return Response(
                {"error": "is_visible must be a boolean."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        review.is_visible = is_visible
        review.save(update_fields=["is_visible"])

        return Response(
            {
                "message": (
                    "Review restored successfully."
                    if is_visible
                    else "Review hidden successfully."
                ),
                "review": AdminReviewSerializer(review).data,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request, review_id):
        review = get_object_or_404(
            Review,
            id=review_id,
        )

        review.delete()

        return Response(
            {"message": "Review deleted permanently."},
            status=status.HTTP_200_OK,
        )