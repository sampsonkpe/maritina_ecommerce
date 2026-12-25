import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Star,
  Archive,
  RotateCcw,
  X,
  ChevronDown,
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
  const [showArchived, setShowArchived] = useState(false);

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

  const controlsDisabled = disabled || processing;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-(--color-text)">
          Product images
        </h2>

        {activeImages.length > 0 && (
          <span className="text-xs text-(--color-text-muted)">
            {activeImages.length}{" "}
            {activeImages.length === 1 ? "image" : "images"}
          </span>
        )}
      </div>

      {/* Upload */}
      <label
        className={`flex cursor-pointer items-center gap-3 rounded-(--radius-md) border border-dashed border-(--color-border) bg-(--color-surface-muted) px-4 py-3 transition-colors hover:border-(--color-text-muted) ${
          controlsDisabled
            ? "pointer-events-none opacity-50"
            : ""
        }`}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-(--radius-md) border border-(--color-border) bg-(--color-surface)">
          <ImagePlus
            size={17}
            className="text-(--color-text-muted)"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-(--color-text)">
            Add images
          </p>
          <p className="text-xs text-(--color-text-muted)">
            Select multiple image files
          </p>
        </div>

        <span className="text-xs font-medium text-(--color-text-muted)">
          Browse
        </span>

        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={controlsDisabled}
          onChange={handleFileSelection}
        />
      </label>

      {/* Current gallery */}
      {activeImages.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-(--color-text-muted)">
            Current gallery
          </h3>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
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
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-(--color-surface) px-1.5 py-1 text-[10px] font-semibold shadow">
                      <Star size={10} />
                      Primary
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                  <div className="flex items-center">
                    <button
                      type="button"
                      aria-label="Move image up"
                      title="Move image up"
                      disabled={controlsDisabled || index === 0}
                      onClick={() =>
                        handleReorder(image.id, -1)
                      }
                      className="rounded p-1.5 text-(--color-text-muted) hover:bg-(--color-surface-muted) disabled:opacity-30"
                    >
                      <ArrowUp size={13} />
                    </button>

                    <button
                      type="button"
                      aria-label="Move image down"
                      title="Move image down"
                      disabled={
                        controlsDisabled ||
                        index === activeImages.length - 1
                      }
                      onClick={() =>
                        handleReorder(image.id, 1)
                      }
                      className="rounded p-1.5 text-(--color-text-muted) hover:bg-(--color-surface-muted) disabled:opacity-30"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>

                  <div className="flex items-center">
                    {!image.is_primary && (
                      <button
                        type="button"
                        aria-label="Set as primary image"
                        title="Set as primary"
                        disabled={controlsDisabled}
                        onClick={() =>
                          handleSetPrimary(image.id)
                        }
                        className="rounded p-1.5 text-(--color-text-muted) hover:bg-(--color-surface-muted) disabled:opacity-30"
                      >
                        <Star size={13} />
                      </button>
                    )}

                    <button
                      type="button"
                      title="Archive image"
                      aria-label="Archive image"
                      disabled={controlsDisabled}
                      onClick={() => handleArchive(image.id)}
                      className="rounded p-1.5 text-(--color-danger) hover:bg-(--color-danger)/10 disabled:opacity-30"
                    >
                      <Archive size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending uploads */}
      {previews.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-(--color-text-muted)">
              New uploads
            </h3>

            <span className="text-xs text-(--color-text-muted)">
              {previews.length} selected
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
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
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-(--color-surface) px-1.5 py-1 text-[10px] font-semibold shadow">
                      Primary
                    </span>
                  )}
                </div>

                <div className="space-y-1 p-1.5">
                  <p className="truncate text-[10px] text-(--color-text-muted)">
                    {file.name}
                  </p>

                  <div className="flex items-center justify-between gap-1">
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
                      className="truncate text-[10px] font-medium hover:text-(--color-text) disabled:opacity-50"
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
                      className="shrink-0 rounded p-1 text-(--color-danger) hover:bg-(--color-danger)/10 disabled:opacity-50"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Archived images */}
      {archivedImages.length > 0 && (
        <div className="border-t border-(--color-border) pt-2">
          <button
            type="button"
            onClick={() => setShowArchived((current) => !current)}
            className="flex w-full items-center justify-between py-1 text-xs font-medium text-(--color-text-muted) hover:text-(--color-text)"
          >
            <span>
              Archived images ({archivedImages.length})
            </span>

            <ChevronDown
              size={15}
              className={`transition-transform ${
                showArchived ? "rotate-180" : ""
              }`}
            />
          </button>

          {showArchived && (
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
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

                  <button
                    type="button"
                    disabled={controlsDisabled}
                    onClick={() => handleRestore(image.id)}
                    className="flex w-full items-center justify-center gap-1.5 p-2 text-[10px] font-medium hover:bg-(--color-surface-muted) disabled:opacity-50"
                  >
                    <RotateCcw size={12} />
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-(--color-danger)">
          {error}
        </p>
      )}
    </section>
  );
}