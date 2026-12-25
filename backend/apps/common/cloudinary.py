import logging

import cloudinary.uploader
from cloudinary.exceptions import Error as CloudinaryError

from maritina_ecommerce.cloudinary_config import configure_cloudinary


logger = logging.getLogger(__name__)


class CloudinaryUploadError(Exception):
    """Raised when an image cannot be uploaded to Cloudinary."""


def upload_image(uploaded_file, *, folder, transformation=None):
    """
    Upload an image to Cloudinary and return its secure URL.
    """

    configure_cloudinary()

    options = {
        "folder": folder,
        "resource_type": "image",
    }

    if transformation is not None:
        options["transformation"] = transformation

    try:
        result = cloudinary.uploader.upload(
            uploaded_file,
            **options,
        )

    except CloudinaryError as exc:
        logger.exception(
            "Cloudinary image upload failed. Folder: %s",
            folder,
        )

        raise CloudinaryUploadError(
            "The image could not be uploaded to Cloudinary."
        ) from exc

    except Exception as exc:
        logger.exception(
            "Unexpected image upload failure. Folder: %s",
            folder,
        )

        raise CloudinaryUploadError(
            "An unexpected error occurred during image upload."
        ) from exc

    secure_url = result.get("secure_url")

    if not secure_url:
        logger.error(
            "Cloudinary returned no secure URL. Folder: %s",
            folder,
        )

        raise CloudinaryUploadError(
            "Cloudinary did not return a secure image URL."
        )

    return secure_url


def delete_image(public_id):
    """
    Delete an image from Cloudinary using its public ID.
    """

    configure_cloudinary()

    return cloudinary.uploader.destroy(
        public_id,
        resource_type="image",
        invalidate=True,
    )