// frontend/src/pages/Admin/AdminProductsPage.tsx

import { useCallback, useEffect, useState } from "react";
import { Plus, Package, Pencil } from "lucide-react";
import axios from "axios";

import { productService } from "../../services/productService";
import ProductForm from "../../components/admin/ProductForm";

import type {
  Category,
  PaginatedResponse,
  Product,
  ProductListParams,
  ProductWritePayload,
} from "../../types/product";

import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import Alert from "../../components/common/Alert";
import LoadingState from "../../components/common/LoadingState";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import PageContainer from "../../components/common/PageContainer";

interface ProductFilters {
  search: string;
  category: string;
  status: string;
}

type ProductLifecycleAction =
  | "activate"
  | "deactivate"
  | "archive"
  | "restore";

const INITIAL_FILTERS: ProductFilters = {
  search: "",
  category: "",
  status: "all",
};

const PAGE_SIZE = 10;

function getProductActionError(error: unknown): string {
  const fallback =
    "We couldn't save this product. Please try again.";

  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  const data = error.response?.data;

  if (!data) {
    return fallback;
  }

  if (typeof data === "string") {
    return data;
  }

  if (typeof data !== "object") {
    return fallback;
  }

  const response = data as Record<string, unknown>;

  if (typeof response.detail === "string") {
    return response.detail;
  }

  if (typeof response.message === "string") {
    return response.message;
  }

  const extractMessages = (value: unknown): string[] => {
    if (typeof value === "string") {
      return [value];
    }

    if (Array.isArray(value)) {
      return value.flatMap(extractMessages);
    }

    if (value && typeof value === "object") {
      return Object.values(value).flatMap(extractMessages);
    }

    return [];
  };

  const messages = extractMessages(response);

  return messages.length > 0
    ? [...new Set(messages)].join(" ")
    : fallback;
}

function getProductStatus(product: Product) {
  if (product.is_archived) return "archived";
  if (!product.is_active) return "inactive";
  return "active";
}

function ProductStatus({ product }: { product: Product }) {
  const status = getProductStatus(product);

  const styles = {
    active: "text-(--color-success)",
    inactive: "text-(--color-text-muted)",
    archived: "text-(--color-warning)",
  };

  const labels = {
    active: "Active",
    inactive: "Inactive",
    archived: "Archived",
  };

  return (
    <span className={`text-sm font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function getProductImage(product: Product) {
  const primaryImage = product.images.find(
    (image) => image.is_primary && !image.is_archived
  );

  const firstActiveImage = product.images.find(
    (image) => !image.is_archived
  );

  return (
    primaryImage?.image ??
    firstActiveImage?.image ??
    product.image
  );
}

function getAvailableStock(product: Product) {
  return product.variants.reduce(
    (total, variant) => total + variant.available_stock,
    0
  );
}

function getVariantCount(product: Product) {
  return product.variants.length;
}

function getNextImageDisplayOrder(product: Product) {
  const activeImages = (product.images ?? []).filter(
    (image) => !image.is_archived
  );

  if (activeImages.length === 0) {
    return 0;
  }

  return (
    Math.max(
      ...activeImages.map((image) => image.display_order)
    ) + 1
  );
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [filters, setFilters] = useState<ProductFilters>(
    INITIAL_FILTERS
  );

  const [page, setPage] = useState(1);

  const [pagination, setPagination] =
    useState<PaginatedResponse<Product> | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const [processingId, setProcessingId] = useState<number | null>(
    null
  );

  const [formMode, setFormMode] = useState<
    "create" | "edit" | null
  >(null);

  const [editingProduct, setEditingProduct] =
    useState<Product | null>(null);

  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [loadingProductId, setLoadingProductId] =
    useState<number | null>(null);

  // Build API parameters from the current filters and page.
  const buildCatalogueParams = useCallback(
    (targetPage = page): ProductListParams => {
      const params: ProductListParams = {
        page: targetPage,
      };

      if (filters.search.trim()) {
        params.search = filters.search.trim();
      }

      if (filters.category) {
        params.category = Number(filters.category);
      }

      if (filters.status === "active") {
        params.is_active = true;
        params.is_archived = false;
      } else if (filters.status === "inactive") {
        params.is_active = false;
        params.is_archived = false;
      } else if (filters.status === "archived") {
        params.is_archived = true;
      }

      return params;
    },
    [filters, page]
  );

  const loadProducts = useCallback(async () => {
    return productService.getCatalogueProducts(
      buildCatalogueParams()
    );
  }, [buildCatalogueParams]);

  // Load categories once when the page mounts.
  useEffect(() => {
    let cancelled = false;

    productService
      .getCategories()
      .then((data) => {
        if (!cancelled) {
          setCategories(data);
        }
      })
      .catch((error) => {
        console.error("Failed to load categories:", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load products whenever filters or pagination change.
  useEffect(() => {
    let cancelled = false;

    loadProducts()
      .then((data) => {
        if (cancelled) return;

        setProducts(data.results);
        setPagination(data);
        setError("");
      })
      .catch((error) => {
        if (cancelled) return;

        console.error("Failed to load products:", error);

        setError(
          "We couldn't load the product catalogue. Please try again."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadProducts]);

  // Update a filter and return to the first page.
  const updateFilter = (
    key: keyof ProductFilters,
    value: string
  ) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
    }));

    setPage(1);
    setLoading(true);
    setError("");
    setActionError("");
    setActionSuccess("");
  };

  // Clear all catalogue filters.
  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
    setLoading(true);
    setError("");
    setActionError("");
    setActionSuccess("");
  };

  // Open the product creation form.
  const handleCreateProduct = () => {
    if (formSubmitting || loadingProductId !== null) return;

    setEditingProduct(null);
    setFormMode("create");
    setFormError("");
    setActionError("");
    setActionSuccess("");
  };

  // Fetch the complete product before opening the edit form.
  const handleEditProduct = async (product: Product) => {
    if (
      formSubmitting ||
      loadingProductId !== null ||
      processingId !== null
    ) {
      return;
    }

    setLoadingProductId(product.id);
    setFormError("");
    setActionError("");
    setActionSuccess("");

    try {
      const fullProduct = await productService.getCatalogueProduct(
        product.id
      );

      setEditingProduct(fullProduct);
      setFormMode("edit");
    } catch (error) {
      console.error("Failed to load product details:", error);

      setActionError(
        "We couldn't load this product's details. Please try again."
      );
    } finally {
      setLoadingProductId(null);
    }
  };

  // Close the product form.
  const handleCancelProductForm = () => {
    if (formSubmitting) return;

    setFormMode(null);
    setEditingProduct(null);
    setFormError("");
  };

  // Create or update a product.
  const handleProductSubmit = async (
    payload: ProductWritePayload,
    pendingFiles: File[],
    primaryPendingIndex: number | null
  ) => {
    const submittedMode = formMode;

    if (!submittedMode) return;

    if (submittedMode === "edit" && !editingProduct) {
      setFormError("The product being edited could not be found.");
      return;
    }

    setFormSubmitting(true);
    setFormError("");

    let savedProduct: Product;

    try {
      if (submittedMode === "create") {
        savedProduct = await productService.createProduct(payload);
      } else {
        savedProduct = await productService.updateCatalogueProduct(
          editingProduct!.id,
          payload
        );
      }
    } catch (error) {
      console.error("Product save failed:", error);
      setFormError(getProductActionError(error));
      setFormSubmitting(false);
      return;
    }

    // Close the form before uploading images to prevent
    // accidental duplicate product submissions.
    setFormMode(null);
    setEditingProduct(null);
    setActionError("");
    setActionSuccess("");
    setError("");
    setLoading(true);

    const productName = savedProduct.name;

    let uploadedCount = 0;
    let failedCount = 0;

    // Determine the next available image display order.
    const nextDisplayOrder = getNextImageDisplayOrder(savedProduct);

    // Upload sequentially to preserve the selected display order.
    for (let index = 0; index < pendingFiles.length; index += 1) {
      try {
        await productService.uploadProductImage(
          savedProduct.id,
          pendingFiles[index],
          {
            display_order: nextDisplayOrder + index,
            ...(primaryPendingIndex === index
              ? { is_primary: true }
              : {}),
          }
        );

        uploadedCount += 1;
      } catch (error) {
        console.error(
          `Failed to upload product image ${pendingFiles[index].name}:`,
          error
        );

        failedCount += 1;
      }
    }

    if (failedCount > 0) {
      setActionError(
        `${productName} was saved, but ${failedCount} image(s) could not be uploaded.`
      );
    } else if (uploadedCount > 0) {
      setActionSuccess(
        `${productName} was saved and ${uploadedCount} image(s) uploaded successfully.`
      );
    } else {
      setActionSuccess(
        `${productName} has been ${
          submittedMode === "create" ? "created" : "updated"
        } successfully.`
      );
    }

    // Refresh the catalogue using the current filters.
    const targetPage = submittedMode === "create" ? 1 : page;
    const params = buildCatalogueParams(targetPage);

    try {
      const data = await productService.getCatalogueProducts(params);

      setProducts(data.results);
      setPagination(data);

      if (submittedMode === "create" && page !== 1) {
        setPage(1);
      }

      setError("");
    } catch (refreshError) {
      console.error("Catalogue refresh failed:", refreshError);

      setError(
        "The product was saved, but the catalogue couldn't be refreshed. Please try again."
      );
    } finally {
      setLoading(false);
      setFormSubmitting(false);
    }
  };

  // Activate, deactivate, archive or restore a product.
  const handleLifecycleChange = async (
    product: Product,
    action: ProductLifecycleAction
  ) => {
    if (
      processingId !== null ||
      formSubmitting ||
      loadingProductId !== null
    ) {
      return;
    }

    const actionDetails = {
      activate: {
        label: "activate",
        success: "has been activated.",
        confirm: `Activate "${product.name}"?`,
        execute: productService.activateProduct,
      },
      deactivate: {
        label: "deactivate",
        success: "has been deactivated.",
        confirm: `Deactivate "${product.name}"?`,
        execute: productService.deactivateProduct,
      },
      archive: {
        label: "archive",
        success: "has been archived.",
        confirm: `Archive "${product.name}"?`,
        execute: productService.archiveProduct,
      },
      restore: {
        label: "restore",
        success: "has been restored.",
        confirm: `Restore "${product.name}"?`,
        execute: productService.restoreProduct,
      },
    } satisfies Record<
      ProductLifecycleAction,
      {
        label: string;
        success: string;
        confirm: string;
        execute: (id: number) => Promise<Product>;
      }
    >;

    const selectedAction = actionDetails[action];

    if (!window.confirm(selectedAction.confirm)) {
      return;
    }

    setProcessingId(product.id);
    setActionError("");
    setActionSuccess("");

    try {
      await selectedAction.execute(product.id);

      setActionSuccess(
        `${product.name} ${selectedAction.success}`
      );

      setLoading(true);

      const data = await loadProducts();

      setProducts(data.results);
      setPagination(data);
      setError("");
    } catch (error) {
      console.error(
        `Product ${selectedAction.label} action failed:`,
        error
      );

      setActionError(getProductActionError(error));
    } finally {
      setLoading(false);
      setProcessingId(null);
    }
  };

  const totalPages = pagination
    ? Math.ceil(pagination.count / PAGE_SIZE)
    : 0;

  const hasFilters =
    filters.search !== "" ||
    filters.category !== "" ||
    filters.status !== "all";

  const actionsDisabled =
    processingId !== null ||
    loadingProductId !== null ||
    formSubmitting;

  return (
    <PageContainer className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Catalogue Management
          </h1>

          <p className="mt-2 text-sm text-(--color-text-muted)">
            Manage your products, variants and catalogue visibility.
          </p>
        </div>

        <Button
          onClick={handleCreateProduct}
          disabled={actionsDisabled}
        >
          <Plus size={17} aria-hidden="true" />
          Add product
        </Button>
      </div>

      {/* Notifications */}
      {actionError && (
        <Alert message={actionError} variant="error" />
      )}

      {actionSuccess && (
        <Alert message={actionSuccess} variant="success" />
      )}

      {/* Product creation and editing */}
      {formMode && (
        <section className="rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-5 sm:p-6">
          <div className="mb-6">
            <h2 className="text-xl font-semibold tracking-tight">
              {formMode === "create"
                ? "Add a new product"
                : "Edit product"}
            </h2>

            <p className="mt-2 text-sm text-(--color-text-muted)">
              {formMode === "create"
                ? "Add a product to your catalogue."
                : `Update the details for ${editingProduct?.name}.`}
            </p>
          </div>

          <ProductForm
            key={editingProduct?.id ?? "new-product"}
            categories={categories}
            product={editingProduct}
            submitting={formSubmitting}
            submitError={formError}
            onSubmit={handleProductSubmit}
            onCancel={handleCancelProductForm}
          />
        </section>
      )}

      {/* Catalogue toolbar */}
      <section className="rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-5 sm:p-6">
        <div className="mb-5">
          <p className="mt-1 text-xs text-(--color-text-muted)">
            {pagination?.count ?? 0} products in the catalogue
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Input
            label="Search products"
            name="search"
            placeholder="Search by product name..."
            value={filters.search}
            onChange={(event) =>
              updateFilter("search", event.target.value)
            }
          />

          <Select
            label="Category"
            name="category"
            value={filters.category}
            onChange={(event) =>
              updateFilter("category", event.target.value)
            }
          >
            <option value="">All categories</option>

            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>

          <Select
            label="Product status"
            name="status"
            value={filters.status}
            onChange={(event) =>
              updateFilter("status", event.target.value)
            }
          >
            <option value="all">All products</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </Select>
        </div>

        {hasFilters && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-sm font-medium text-(--color-text-muted) underline underline-offset-4 transition-colors hover:text-(--color-text)"
            >
              Clear filters
            </button>
          </div>
        )}
      </section>

      {/* Product table */}
      <section className="overflow-hidden rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface)">
        {loading ? (
          <LoadingState message="Loading product catalogue..." />
        ) : error ? (
          <div className="p-5 sm:p-6">
            <ErrorState
              title="Unable to load products"
              message={error}
            />

            <div className="mt-4 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => {
                  setLoading(true);

                  loadProducts()
                    .then((data) => {
                      setProducts(data.results);
                      setPagination(data);
                      setError("");
                    })
                    .catch((error) => {
                      console.error(
                        "Failed to reload products:",
                        error
                      );

                      setError(
                        "We couldn't load the product catalogue. Please try again."
                      );
                    })
                    .finally(() => setLoading(false));
                }}
              >
                Try again
              </Button>
            </div>
          </div>
        ) : products.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              title={
                hasFilters
                  ? "No products match your filters."
                  : "No products have been added yet."
              }
            />
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead className="border-b border-(--color-border) bg-(--color-surface-muted)">
                  <tr>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                      Product
                    </th>

                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                      Category
                    </th>

                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                      Variants
                    </th>

                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                      Available stock
                    </th>

                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                      Status
                    </th>

                    <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-(--color-border)">
                  {products.map((product) => {
                    const image = getProductImage(product);

                    const category = categories.find(
                      (item) => item.id === product.category
                    );

                    return (
                      <tr
                        key={product.id}
                        className="transition-colors hover:bg-(--color-surface-muted)/60"
                      >
                        <td className="px-6 py-4">
                          <div className="flex min-w-56 items-center gap-3">
                            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-(--radius-md) border border-(--color-border) bg-(--color-surface-muted)">
                              {image ? (
                                <img
                                  src={image}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-(--color-text-muted)">
                                  <Package size={19} />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-(--color-text)">
                                {product.name}
                              </p>

                              <p className="mt-1 text-xs text-(--color-text-muted)">
                                ID: #{product.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-sm text-(--color-text-muted)">
                          {category?.name ?? "Uncategorised"}
                        </td>

                        <td className="px-6 py-4 text-sm text-(--color-text)">
                          {getVariantCount(product)}
                        </td>

                        <td className="px-6 py-4">
                          <span className="text-sm font-medium tabular-nums">
                            {getAvailableStock(product)}
                          </span>

                          <span className="ml-1 text-xs text-(--color-text-muted)">
                            units
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <ProductStatus product={product} />
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex flex-wrap justify-end gap-2">
                            {processingId === product.id ||
                            loadingProductId === product.id ? (
                              <Button
                                variant="secondary"
                                disabled
                              >
                                Please wait...
                              </Button>
                            ) : (
                              <>
                                <Button
                                  variant="secondary"
                                  onClick={() =>
                                    handleEditProduct(product)
                                  }
                                  disabled={actionsDisabled}
                                >
                                  <Pencil
                                    size={15}
                                    aria-hidden="true"
                                  />
                                  Edit
                                </Button>

                                {product.is_archived ? (
                                  <Button
                                    variant="secondary"
                                    onClick={() =>
                                      handleLifecycleChange(
                                        product,
                                        "restore"
                                      )
                                    }
                                    disabled={actionsDisabled}
                                  >
                                    Restore
                                  </Button>
                                ) : (
                                  <>
                                    {product.is_active ? (
                                      <Button
                                        variant="secondary"
                                        onClick={() =>
                                          handleLifecycleChange(
                                            product,
                                            "deactivate"
                                          )
                                        }
                                        disabled={actionsDisabled}
                                      >
                                        Deactivate
                                      </Button>
                                    ) : (
                                      <Button
                                        variant="secondary"
                                        onClick={() =>
                                          handleLifecycleChange(
                                            product,
                                            "activate"
                                          )
                                        }
                                        disabled={actionsDisabled}
                                      >
                                        Activate
                                      </Button>
                                    )}

                                    <Button
                                      variant="secondary"
                                      onClick={() =>
                                        handleLifecycleChange(
                                          product,
                                          "archive"
                                        )
                                      }
                                      disabled={actionsDisabled}
                                    >
                                      Archive
                                    </Button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile product cards */}
            <div className="divide-y divide-(--color-border) md:hidden">
              {products.map((product) => {
                const image = getProductImage(product);

                const category = categories.find(
                  (item) => item.id === product.category
                );

                return (
                  <article
                    key={product.id}
                    className="space-y-4 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-(--radius-md) border border-(--color-border) bg-(--color-surface-muted)">
                        {image ? (
                          <img
                            src={image}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-(--color-text-muted)">
                            <Package size={20} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold">
                          {product.name}
                        </h3>

                        <p className="mt-1 text-xs text-(--color-text-muted)">
                          {category?.name ?? "Uncategorised"}
                        </p>

                        <div className="mt-2">
                          <ProductStatus product={product} />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-(--radius-md) bg-(--color-surface-muted) p-3">
                      <div>
                        <p className="text-xs text-(--color-text-muted)">
                          Variants
                        </p>

                        <p className="mt-1 text-sm font-semibold">
                          {getVariantCount(product)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-(--color-text-muted)">
                          Available stock
                        </p>

                        <p className="mt-1 text-sm font-semibold tabular-nums">
                          {getAvailableStock(product)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {processingId === product.id ||
                      loadingProductId === product.id ? (
                        <Button
                          variant="secondary"
                          className="col-span-2"
                          disabled
                        >
                          Please wait...
                        </Button>
                      ) : (
                        <>
                          <Button
                            variant="secondary"
                            className="col-span-2"
                            onClick={() =>
                              handleEditProduct(product)
                            }
                            disabled={actionsDisabled}
                          >
                            <Pencil
                              size={15}
                              aria-hidden="true"
                            />
                            Edit product
                          </Button>

                          {product.is_archived ? (
                            <Button
                              variant="secondary"
                              className="col-span-2"
                              onClick={() =>
                                handleLifecycleChange(
                                  product,
                                  "restore"
                                )
                              }
                              disabled={actionsDisabled}
                            >
                              Restore product
                            </Button>
                          ) : (
                            <>
                              <Button
                                variant="secondary"
                                onClick={() =>
                                  handleLifecycleChange(
                                    product,
                                    product.is_active
                                      ? "deactivate"
                                      : "activate"
                                  )
                                }
                                disabled={actionsDisabled}
                              >
                                {product.is_active
                                  ? "Deactivate"
                                  : "Activate"}
                              </Button>

                              <Button
                                variant="secondary"
                                onClick={() =>
                                  handleLifecycleChange(
                                    product,
                                    "archive"
                                  )
                                }
                                disabled={actionsDisabled}
                              >
                                Archive
                              </Button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-4 border-t border-(--color-border) px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-(--color-text-muted)">
                Showing{" "}
                {(page - 1) * PAGE_SIZE + 1}
                {"–"}
                {Math.min(
                  page * PAGE_SIZE,
                  pagination?.count ?? 0
                )}
                {" of "}
                {pagination?.count ?? 0} products
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current - 1);
                  }}
                  disabled={page <= 1 || loading}
                >
                  Previous
                </Button>

                <span className="px-2 text-xs text-(--color-text-muted) tabular-nums">
                  {page} / {Math.max(totalPages, 1)}
                </span>

                <Button
                  variant="secondary"
                  onClick={() => {
                    setLoading(true);
                    setPage((current) => current + 1);
                  }}
                  disabled={!pagination?.next || loading}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
    </PageContainer>
  );
}