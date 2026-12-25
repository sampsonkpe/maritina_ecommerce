// src/components/admin/ProductImageManager.tsx

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Star,
  Archive,
  RotateCcw,
  X,
} from "lucide-react";

import { productService } from "../../services/productService";
import type { ProductImage } from "../../types/product";

interface ProductImageManagerProps {
  productId?: number;
  images: ProductImage[];
  pendingFiles: File[];
  primaryPendingIndex: number | null;
  onPrimaryPendingIndexChange: (index: number | null) => void;
  onPendingFilesChange: (files: File[]) => void;
  onImagesChange: (images: ProductImage[]) => void;
  disabled?: boolean;
}

export default function ProductImageManager({
  productId,
  images,
  pendingFiles,
  primaryPendingIndex,
  onPrimaryPendingIndexChange,
  onPendingFilesChange,
  onImagesChange,
  disabled = false,
}: ProductImageManagerProps) {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const activeImages = useMemo(
    () =>
      [...images]
        .filter((image) => !image.is_archived)
        .sort(
          (a, b) =>
            a.display_order - b.display_order || a.id - b.id
        ),
    [images]
  );

  const archivedImages = useMemo(
    () =>
      [...images]
        .filter((image) => image.is_archived)
        .sort(
          (a, b) =>
            a.display_order - b.display_order || a.id - b.id
        ),
    [images]
  );

  const previews = useMemo(
    () =>
      pendingFiles.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [pendingFiles]
  );

  useEffect(() => {
    return () => {
      previews.forEach(({ url }) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  const refreshImages = async () => {
    if (!productId) return;

    const product = await productService.getProduct(productId);
    onImagesChange(product.images);
  };

  const handleFileSelection = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    const imageFiles = selectedFiles.filter((file) =>
      file.type.startsWith("image/")
    );

    if (imageFiles.length === 0) return;

    setError("");
    onPendingFilesChange([...pendingFiles, ...imageFiles]);

    // Allow selecting the same file again if needed.
    event.target.value = "";
  };

  const removePendingFile = (index: number) => {
    onPendingFilesChange(
      pendingFiles.filter((_, fileIndex) => fileIndex !== index)
    );

    if (primaryPendingIndex === index) {
      onPrimaryPendingIndexChange(null);
    } else if (
      primaryPendingIndex !== null &&
      primaryPendingIndex > index
    ) {
      onPrimaryPendingIndexChange(primaryPendingIndex - 1);
    }
  };

  const runImageAction = async (
    action: () => Promise<unknown>
  ) => {
    if (!productId || processing || disabled) return;

    setProcessing(true);
    setError("");

    try {
      await action();
      await refreshImages();
    } catch (actionError) {
      console.error("Product image action failed:", actionError);

      setError(
        "We couldn't update the product images. Please try again."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleSetPrimary = (imageId: number) => {
    if (!productId) return;

    void runImageAction(() =>
      productService.setPrimaryImage(productId, imageId)
    );
  };

  const handleArchive = (imageId: number) => {
    if (!productId) return;

    void runImageAction(() =>
      productService.archiveProductImage(productId, imageId)
    );
  };

  const handleRestore = (imageId: number) => {
    if (!productId) return;

    void runImageAction(() =>
      productService.restoreProductImage(productId, imageId)
    );
  };

  const handleReorder = (
    imageId: number,
    direction: -1 | 1
  ) => {
    if (!productId) return;

    const currentIndex = activeImages.findIndex(
      (image) => image.id === imageId
    );

    const targetIndex = currentIndex + direction;

    if (
      currentIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= activeImages.length
    ) {
      return;
    }

    const reordered = [...activeImages];

    [reordered[currentIndex], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[currentIndex],
    ];

    void runImageAction(() =>
      productService.reorderProductImages(
        productId,
        reordered.map((image, index) => ({
          id: image.id,
          display_order: index,
        }))
      )
    );
  };

  return (
    <section className="space-y-5 border-t border-(--color-border) pt-6">
      <div>
        <h2 className="text-lg font-semibold text-(--color-text)">
          Product images
        </h2>

        <p className="mt-1 text-sm text-(--color-text-muted)">
          Upload product photos, choose the primary image and arrange
          the gallery.
        </p>
      </div>

      <label
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-(--radius-md) border-2 border-dashed border-(--color-border) bg-(--color-surface-muted) px-5 py-8 text-center transition-colors hover:border-(--color-text-muted) ${
          disabled || processing
            ? "pointer-events-none opacity-50"
            : ""
        }`}
      >
        <ImagePlus
          size={25}
          className="text-(--color-text-muted)"
        />

        <span className="text-sm font-medium">
          Select product images
        </span>

        <span className="text-xs text-(--color-text-muted)">
          You can select multiple image files.
        </span>

        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={disabled || processing}
          onChange={handleFileSelection}
        />
      </label>

      {activeImages.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">
            Current gallery
          </h3>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {activeImages.map((image, index) => (
              <div
                key={image.id}
                className="overflow-hidden rounded-(--radius-md) border border-(--color-border)"
              >
                <div className="relative aspect-square bg-(--color-surface-muted)">
                  <img
                    src={image.image}
                    alt={`Product image ${index + 1}`}
                    className="h-full w-full object-cover"
                  />

                  {image.is_primary && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-(--color-surface) px-2 py-1 text-xs font-semibold shadow">
                      <Star size={12} />
                      Primary
                    </span>
                  )}
                </div>

                <div className="space-y-2 p-2">
                  {!image.is_primary && (
                    <button
                      type="button"
                      disabled={disabled || processing}
                      onClick={() => handleSetPrimary(image.id)}
                      className="w-full text-left text-xs font-medium text-(--color-text-muted) hover:text-(--color-text) disabled:opacity-50"
                    >
                      Set as primary
                    </button>
                  )}

                  <div className="flex items-center justify-between gap-1">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        aria-label="Move image up"
                        title="Move image up"
                        disabled={
                          disabled ||
                          processing ||
                          index === 0
                        }
                        onClick={() =>
                          handleReorder(image.id, -1)
                        }
                        className="rounded p-1.5 hover:bg-(--color-surface-muted) disabled:opacity-30"
                      >
                        <ArrowUp size={15} />
                      </button>

                      <button
                        type="button"
                        aria-label="Move image down"
                        title="Move image down"
                        disabled={
                          disabled ||
                          processing ||
                          index === activeImages.length - 1
                        }
                        onClick={() =>
                          handleReorder(image.id, 1)
                        }
                        className="rounded p-1.5 hover:bg-(--color-surface-muted) disabled:opacity-30"
                      >
                        <ArrowDown size={15} />
                      </button>
                    </div>

                    <button
                      type="button"
                      title="Archive image"
                      aria-label="Archive image"
                      disabled={disabled || processing}
                      onClick={() => handleArchive(image.id)}
                      className="rounded p-1.5 text-(--color-danger) hover:bg-(--color-danger)/10 disabled:opacity-30"
                    >
                      <Archive size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {archivedImages.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">
            Archived images
          </h3>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {archivedImages.map((image) => (
              <div
                key={image.id}
                className="overflow-hidden rounded-(--radius-md) border border-(--color-border) opacity-75"
              >
                <div className="aspect-square bg-(--color-surface-muted)">
                  <img
                    src={image.image}
                    alt="Archived product"
                    className="h-full w-full object-cover grayscale"
                  />
                </div>

                <div className="p-2">
                  <button
                    type="button"
                    disabled={disabled || processing}
                    onClick={() => handleRestore(image.id)}
                    className="inline-flex items-center gap-2 text-xs font-medium hover:text-(--color-text-muted) disabled:opacity-50"
                  >
                    <RotateCcw size={14} />
                    Restore image
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {previews.length > 0 && (
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold">
              Images to upload
            </h3>

            <p className="mt-1 text-xs text-(--color-text-muted)">
              These images will be uploaded when you save the product.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {previews.map(({ file, url }, index) => (
              <div
                key={`${file.name}-${index}`}
                className="overflow-hidden rounded-(--radius-md) border border-(--color-border)"
              >
                <div className="relative aspect-square bg-(--color-surface-muted)">
                  <img
                    src={url}
                    alt={file.name}
                    className="h-full w-full object-cover"
                  />

                  {primaryPendingIndex === index && (
                    <span className="absolute left-2 top-2 rounded-full bg-(--color-surface) px-2 py-1 text-xs font-semibold shadow">
                      Primary
                    </span>
                  )}
                </div>

                <div className="space-y-2 p-2">
                  <p className="truncate text-xs text-(--color-text-muted)">
                    {file.name}
                  </p>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onPrimaryPendingIndexChange(
                          primaryPendingIndex === index
                            ? null
                            : index
                        )
                      }
                      className="text-xs font-medium hover:text-(--color-text) disabled:opacity-50"
                    >
                      {primaryPendingIndex === index
                        ? "Primary selected"
                        : "Make primary"}
                    </button>

                    <button
                      type="button"
                      aria-label="Remove selected image"
                      disabled={disabled}
                      onClick={() => removePendingFile(index)}
                      className="rounded p-1 text-(--color-danger) hover:bg-(--color-danger)/10"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-(--color-danger)">
          {error}
        </p>
      )}
    </section>
  );
}