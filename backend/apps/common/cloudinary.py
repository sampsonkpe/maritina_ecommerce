import cloudinary.uploader

from maritina_ecommerce.cloudinary_config import configure_cloudinary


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

    result = cloudinary.uploader.upload(
        uploaded_file,
        **options,
    )

    secure_url = result.get("secure_url")

    if not secure_url:
        raise ValueError("Cloudinary did not return a secure image URL.")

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