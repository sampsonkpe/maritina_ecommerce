// src/components/admin/ProductForm.tsx

import { useState } from "react";

import type {
  Category,
  Product,
  ProductImage,
  ProductWritePayload,
} from "../../types/product";

import Button from "../common/Button";
import Input from "../common/Input";
import Select from "../common/Select";
import Textarea from "../common/Textarea";
import ProductImageManager from "./ProductImageManager";

interface ProductFormProps {
  categories: Category[];
  product?: Product | null;
  submitting?: boolean;
  submitError?: string;
  onSubmit: (
    payload: ProductWritePayload,
    pendingFiles: File[],
    primaryPendingIndex: number | null
  ) => Promise<void>;
  onCancel: () => void;
}

interface ProductFormValues {
  name: string;
  description: string;
  category: string;
}

interface InitialVariantValues {
  name: string;
  price: string;
  stock: string;
  lowStockThreshold: string;
}

const EMPTY_PRODUCT: ProductFormValues = {
  name: "",
  description: "",
  category: "",
};

const EMPTY_VARIANT: InitialVariantValues = {
  name: "",
  price: "",
  stock: "0",
  lowStockThreshold: "",
};

export default function ProductForm({
  categories,
  product = null,
  submitting = false,
  submitError = "",
  onSubmit,
  onCancel,
}: ProductFormProps) {
  const isEditing = Boolean(product);

  const [values, setValues] = useState<ProductFormValues>(() =>
    product
      ? {
          name: product.name,
          description: product.description,
          category: String(product.category),
        }
      : EMPTY_PRODUCT
  );

  const [variant, setVariant] =
    useState<InitialVariantValues>(EMPTY_VARIANT);

  const [images, setImages] = useState<ProductImage[]>(
    product?.images ?? []
  );

  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  const [primaryPendingIndex, setPrimaryPendingIndex] =
    useState<number | null>(null);

  const [validationError, setValidationError] = useState("");

  const availableCategories = categories.filter(
    (category) =>
      (category.is_active && !category.is_archived) ||
      category.id === product?.category
  );

  const updateField = (
    field: keyof ProductFormValues,
    value: string
  ) => {
    setValues((current) => ({
      ...current,
      [field]: value,
    }));

    setValidationError("");
  };

  const updateVariant = (
    field: keyof InitialVariantValues,
    value: string
  ) => {
    setVariant((current) => ({
      ...current,
      [field]: value,
    }));

    setValidationError("");
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setValidationError("");

    if (!values.category) {
      setValidationError("Please select a product category.");
      return;
    }

    const payload: ProductWritePayload = {
      name: values.name.trim(),
      description: values.description.trim(),
      category: Number(values.category),
    };

    if (!isEditing) {
      const price = Number(variant.price);
      const stock = Number(variant.stock);

      const threshold =
        variant.lowStockThreshold.trim() === ""
          ? null
          : Number(variant.lowStockThreshold);

      if (!variant.name.trim()) {
        setValidationError("Please enter an initial variant name.");
        return;
      }

      if (
        !variant.price ||
        !Number.isFinite(price) ||
        price <= 0
      ) {
        setValidationError(
          "Enter a valid variant price greater than zero."
        );
        return;
      }

      if (
        variant.stock.trim() === "" ||
        !Number.isInteger(stock) ||
        stock < 0
      ) {
        setValidationError(
          "Stock must be a whole number of zero or more."
        );
        return;
      }

      if (
        threshold !== null &&
        (!Number.isInteger(threshold) || threshold < 0)
      ) {
        setValidationError(
          "The low-stock threshold must be a whole number of zero or more."
        );
        return;
      }

      payload.variants = [
        {
          name: variant.name.trim(),
          price: price.toFixed(2),
          stock,
          low_stock_threshold: threshold,
        },
      ];
    }

    await onSubmit(
      payload,
      pendingFiles,
      primaryPendingIndex
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic product information */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-(--color-text)">
            Product information
          </h2>

          <p className="mt-1 text-sm text-(--color-text-muted)">
            {isEditing
              ? "Update the product's name, description and category."
              : "Enter the basic information for your new product."}
          </p>
        </div>

        <Input
          label="Product name"
          name="name"
          placeholder="e.g. Maritina Classic Bread"
          value={values.name}
          onChange={(event) =>
            updateField("name", event.target.value)
          }
          required
          maxLength={255}
          disabled={submitting}
        />

        <Textarea
          label="Description"
          name="description"
          placeholder="Describe the product..."
          value={values.description}
          onChange={(event) =>
            updateField("description", event.target.value)
          }
          required
          rows={5}
          disabled={submitting}
        />

        <Select
          label="Category"
          name="category"
          value={values.category}
          onChange={(event) =>
            updateField("category", event.target.value)
          }
          required
          disabled={submitting}
        >
          <option value="">Select a category</option>

          {availableCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
              {!category.is_active || category.is_archived
                ? " (Current category)"
                : ""}
            </option>
          ))}
        </Select>

        {availableCategories.length === 0 && (
          <p className="text-sm text-(--color-text-muted)">
            No available categories. Create or activate a category
            before adding a product.
          </p>
        )}
      </section>

      {/* Product image management */}
      <ProductImageManager
        productId={product?.id}
        images={images}
        pendingFiles={pendingFiles}
        onPendingFilesChange={setPendingFiles}
        primaryPendingIndex={primaryPendingIndex}
        onPrimaryPendingIndexChange={setPrimaryPendingIndex}
        onImagesChange={setImages}
        disabled={submitting}
      />

      {/* Initial variant — creation only */}
      {!isEditing && (
        <section className="space-y-4 border-t border-(--color-border) pt-6">
          <div>
            <h2 className="text-lg font-semibold text-(--color-text)">
              Initial variant
            </h2>

            <p className="mt-1 text-sm text-(--color-text-muted)">
              Every new product needs at least one variant. You can
              manage additional variants later.
            </p>
          </div>

          <Input
            label="Variant name"
            name="variant_name"
            placeholder="e.g. Standard, 500g or 1 loaf"
            value={variant.name}
            onChange={(event) =>
              updateVariant("name", event.target.value)
            }
            required
            disabled={submitting}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Price (GH₵)"
              name="variant_price"
              type="number"
              placeholder="0.00"
              value={variant.price}
              onChange={(event) =>
                updateVariant("price", event.target.value)
              }
              min="0.01"
              step="0.01"
              required
              disabled={submitting}
            />

            <Input
              label="Initial stock"
              name="variant_stock"
              type="number"
              placeholder="0"
              value={variant.stock}
              onChange={(event) =>
                updateVariant("stock", event.target.value)
              }
              min="0"
              step="1"
              required
              disabled={submitting}
            />
          </div>

          <Input
            label="Low-stock threshold (optional)"
            name="low_stock_threshold"
            type="number"
            placeholder="Use the default threshold"
            value={variant.lowStockThreshold}
            onChange={(event) =>
              updateVariant(
                "lowStockThreshold",
                event.target.value
              )
            }
            min="0"
            step="1"
            disabled={submitting}
          />

          <p className="text-xs text-(--color-text-muted)">
            Leave the threshold empty to use the system default.
          </p>
        </section>
      )}

      {/* Validation and submission errors */}
      {(validationError || submitError) && (
        <div
          role="alert"
          className="rounded-(--radius-md) border border-(--color-danger)/30 bg-(--color-danger)/5 px-4 py-3 text-sm text-(--color-danger)"
        >
          {validationError || submitError}
        </div>
      )}

      {/* Form actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-(--color-border) pt-5 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>

        <Button
          type="submit"
          disabled={
            submitting ||
            availableCategories.length === 0
          }
        >
          {submitting
            ? "Saving..."
            : isEditing
              ? "Save changes"
              : "Create product"}
        </Button>
      </div>
    </form>
  );
}