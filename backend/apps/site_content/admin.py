from django.contrib import admin
from django.core.exceptions import ValidationError

from apps.common.cloudinary import upload_image

from .forms import SiteImageAdminForm
from .models import SiteImage


@admin.register(SiteImage)
class SiteImageAdmin(admin.ModelAdmin):

    form = SiteImageAdminForm

    list_display = [
        "image_type",
        "image",
        "updated_at",
    ]

    list_filter = [
        "image_type",
    ]

    ordering = [
        "image_type",
    ]

    def save_model(self, request, obj, form, change):
        uploaded_file = form.cleaned_data.get(
            "image_upload"
        )

        if uploaded_file:
            try:
                obj.image = upload_image(
                    uploaded_file,
                    folder="kahwe/site",
                )

            except Exception as error:
                raise ValidationError(
                    f"Cloudinary upload failed: {error}"
                )

        elif not obj.image:
            raise ValidationError(
                "Please upload an image."
            )

        super().save_model(
            request,
            obj,
            form,
            change,
        )