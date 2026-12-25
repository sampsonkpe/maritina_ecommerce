import base64
from io import BytesIO

import cloudinary
import cloudinary.uploader

from django.conf import settings
from django import setup
import os


os.environ.setdefault(
    "DJANGO_SETTINGS_MODULE",
    "maritina_ecommerce.settings",
)

setup()

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
    secure=True,
)

image_data = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII="
)

image_file = BytesIO(image_data)
image_file.name = "cloudinary_connection_test.png"

try:
    print("Starting Cloudinary upload...")

    result = cloudinary.uploader.upload(
        image_file,
        folder="kahwe/diagnostics",
        resource_type="image",
        timeout=30,
    )

    print("\nUPLOAD SUCCESSFUL")
    print("Public ID:", result.get("public_id"))
    print("Secure URL:", result.get("secure_url"))

    deletion = cloudinary.uploader.destroy(
        result["public_id"],
        resource_type="image",
        invalidate=True,
    )

    print("\nDiagnostic image deletion:", deletion)

except Exception as exc:
    print("\nUPLOAD FAILED")
    print("Exception:", type(exc).__name__)
    print("Details:", str(exc))