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
import PageHeader from "../../components/common/PageHeader";

/* ================= TYPES ================= */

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

/* ================= HELPERS ================= */

function getProductActionError(error: unknown): string {
  const fallback = "We couldn't save this product. Please try again.";

  if (!axios.isAxiosError(error)) return fallback;

  const data = error.response?.data;

  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (typeof data !== "object") return fallback;

  const response = data as Record<string, unknown>;

  if (typeof response.detail === "string") return response.detail;
  if (typeof response.message === "string") return response.message;

  const extractMessages = (value: unknown): string[] => {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.flatMap(extractMessages);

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
    active: {
      surface: "bg-(--color-success)/10",
      text: "text-(--color-success)",
      dot: "bg-(--color-success)",
    },
    inactive: {
      surface: "bg-(--color-text-muted)/10",
      text: "text-(--color-text-muted)",
      dot: "bg-(--color-text-muted)",
    },
    archived: {
      surface: "bg-(--color-warning)/10",
      text: "text-(--color-warning)",
      dot: "bg-(--color-warning)",
    },
  };

  const labels = {
    active: "Active",
    inactive: "Inactive",
    archived: "Archived",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${styles[status].surface} ${styles[status].text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles[status].dot}`} />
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

  return primaryImage?.image ?? firstActiveImage?.image ?? product.image;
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

  if (activeImages.length === 0) return 0;

  return Math.max(
    ...activeImages.map((image) => image.display_order)
  ) + 1;
}

/* ================= PAGE ================= */

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [filters, setFilters] = useState<ProductFilters>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [pagination, setPagination] =
    useState<PaginatedResponse<Product> | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const [processingId, setProcessingId] = useState<number | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [loadingProductId, setLoadingProductId] = useState<number | null>(
    null
  );

  /* ================= DATA LOADING ================= */

  const buildCatalogueParams = useCallback(
    (targetPage = page): ProductListParams => {
      const params: ProductListParams = { page: targetPage };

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
    return productService.getCatalogueProducts(buildCatalogueParams());
  }, [buildCatalogueParams]);

  // Load categories once.
  useEffect(() => {
    let cancelled = false;

    productService
      .getCategories()
      .then((data) => {
        if (!cancelled) setCategories(data);
      })
      .catch((error) => {
        console.error("Failed to load categories:", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load catalogue whenever filters or pagination change.
  useEffect(() => {
    let cancelled = false;

    loadProducts()
      .then((data) => {
        if (cancelled) return;

        setProducts(data.results);
        setPagination(data);
        setSelectedProductIds([]);
        setError("");
      })
      .catch((error) => {
        if (cancelled) return;

        console.error("Failed to load products:", error);
        setError("We couldn't load the product catalogue. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadProducts]);

  /* ================= FILTERS ================= */

  const updateFilter = (key: keyof ProductFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
    setLoading(true);
    setError("");
    setActionError("");
    setActionSuccess("");
    setFormMode(null);
    setEditingProduct(null);
    setSelectedProductIds([]);
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
    setLoading(true);
    setError("");
    setActionError("");
    setActionSuccess("");
    setFormMode(null);
    setEditingProduct(null);
    setSelectedProductIds([]);
  };

  /* ================= PRODUCT FORMS ================= */

  const handleCreateProduct = () => {
    if (actionsDisabled) return;

    setEditingProduct(null);
    setFormMode("create");
    setFormError("");
    setActionError("");
    setActionSuccess("");
  };

  // Fetch the complete product before opening the inline edit form.
  const handleEditProduct = async (product: Product) => {
    if (actionsDisabled || formMode !== null) return;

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

  const handleCancelProductForm = () => {
    if (formSubmitting) return;

    setFormMode(null);
    setEditingProduct(null);
    setFormError("");
  };

  // Create or update a product, then upload any pending images.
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

    // Close the form before uploading to prevent duplicate submissions.
    setFormMode(null);
    setEditingProduct(null);
    setActionError("");
    setActionSuccess("");
    setError("");
    setLoading(true);

    const productName = savedProduct.name;
    let uploadedCount = 0;
    let failedCount = 0;

    const nextDisplayOrder = getNextImageDisplayOrder(savedProduct);

    // Upload sequentially to preserve the selected display order.
    for (let index = 0; index < pendingFiles.length; index += 1) {
      try {
        await productService.uploadProductImage(
          savedProduct.id,
          pendingFiles[index],
          {
            display_order: nextDisplayOrder + index,
            ...(primaryPendingIndex === index ? { is_primary: true } : {}),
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

  /* ================= PRODUCT LIFECYCLE ================= */

  const handleLifecycleChange = async (
    product: Product,
    action: ProductLifecycleAction
  ) => {
    if (actionsDisabled) return;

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

    if (!window.confirm(selectedAction.confirm)) return;

    setProcessingId(product.id);
    setActionError("");
    setActionSuccess("");

    try {
      await selectedAction.execute(product.id);

      setActionSuccess(`${product.name} ${selectedAction.success}`);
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

  /* ================= BULK SELECTION ================= */

  const visibleProductIds = products.map((product) => product.id);

  const allVisibleSelected =
    visibleProductIds.length > 0 &&
    visibleProductIds.every((id) => selectedProductIds.includes(id));

  const selectedProducts = products.filter((product) =>
    selectedProductIds.includes(product.id)
  );

  const toggleProductSelection = (productId: number) => {
    setSelectedProductIds((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId]
    );
  };

  const toggleSelectAllProducts = () => {
    if (allVisibleSelected) {
      setSelectedProductIds((current) =>
        current.filter((id) => !visibleProductIds.includes(id))
      );
    } else {
      setSelectedProductIds((current) =>
        Array.from(new Set([...current, ...visibleProductIds]))
      );
    }
  };

  const handleBulkLifecycleChange = async (
    action: Exclude<ProductLifecycleAction, "restore">
  ) => {
    if (selectedProducts.length === 0 || bulkProcessing || actionsDisabled) {
      return;
    }

    const eligibleProducts = selectedProducts.filter((product) => {
      if (product.is_archived) return false;
      if (action === "activate") return !product.is_active;
      if (action === "deactivate") return product.is_active;
      return action === "archive";
    });

    if (eligibleProducts.length === 0) {
      setActionError("There are no selected products eligible for this action.");
      setActionSuccess("");
      return;
    }

    const actionLabels = {
      activate: "activate",
      deactivate: "deactivate",
      archive: "archive",
    };

    const confirmation =
      `${actionLabels[action].charAt(0).toUpperCase()}${actionLabels[action].slice(1)} ` +
      `${eligibleProducts.length} selected product${eligibleProducts.length === 1 ? "" : "s"}?`;

    if (!window.confirm(confirmation)) return;

    const executeAction = {
      activate: productService.activateProduct,
      deactivate: productService.deactivateProduct,
      archive: productService.archiveProduct,
    }[action];

    setBulkProcessing(true);
    setActionError("");
    setActionSuccess("");

    try {
      const results = await Promise.allSettled(
        eligibleProducts.map((product) => executeAction(product.id))
      );

      const successfulCount = results.filter(
        (result) => result.status === "fulfilled"
      ).length;
      const failedCount = results.length - successfulCount;

      if (successfulCount > 0) {
        setActionSuccess(
          `${successfulCount} product${successfulCount === 1 ? "" : "s"} ${action === "archive" ? "archived" : `${action}d`} successfully.`
        );
      }

      if (failedCount > 0) {
        setActionError(
          `${failedCount} product${failedCount === 1 ? "" : "s"} could not be ${action === "archive" ? "archived" : `${action}d`}. Please review the catalogue and try again.`
        );
      }

      setLoading(true);
      const data = await loadProducts();
      setProducts(data.results);
      setPagination(data);
      setSelectedProductIds([]);
      setError("");
    } catch (error) {
      console.error("Bulk product lifecycle action failed:", error);
      setActionError(getProductActionError(error));
    } finally {
      setLoading(false);
      setBulkProcessing(false);
    }
  };

  /* ================= DERIVED STATE ================= */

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
    formSubmitting ||
    bulkProcessing ||
    formMode !== null;

  /* ================= SHARED PRODUCT ACTIONS ================= */

  const renderProductActions = (product: Product, mobile = false) => {
    const isProcessing =
      processingId === product.id || loadingProductId === product.id;

    if (isProcessing) {
      return (
        <Button
          variant="secondary"
          disabled
          className={mobile ? "col-span-2 w-full" : "whitespace-nowrap"}
        >
          Please wait...
        </Button>
      );
    }

    if (product.is_archived) {
      return (
        <>
          <Button
            variant="secondary"
            className={mobile ? "col-span-2 w-full" : "whitespace-nowrap"}
            onClick={() => handleEditProduct(product)}
            disabled={actionsDisabled}
          >
            <Pencil size={15} aria-hidden="true" />
            {mobile ? "Edit product" : "Edit"}
          </Button>
          <Button
            variant="success"
            className={mobile ? "col-span-2 w-full" : "whitespace-nowrap"}
            onClick={() => handleLifecycleChange(product, "restore")}
            disabled={actionsDisabled}
          >
            Restore
          </Button>
        </>
      );
    }

    return (
      <>
        <Button
          variant="secondary"
          className={mobile ? "col-span-2 w-full" : "whitespace-nowrap"}
          onClick={() => handleEditProduct(product)}
          disabled={actionsDisabled}
        >
          <Pencil size={15} aria-hidden="true" />
          {mobile ? "Edit product" : "Edit"}
        </Button>

        <Button
          variant={product.is_active ? "danger" : "success"}
          className="w-full whitespace-nowrap"
          onClick={() =>
            handleLifecycleChange(
              product,
              product.is_active ? "deactivate" : "activate"
            )
          }
          disabled={actionsDisabled}
        >
          {product.is_active ? "Deactivate" : "Activate"}
        </Button>

        <Button
          variant="warning"
          className="w-full whitespace-nowrap"
          onClick={() => handleLifecycleChange(product, "archive")}
          disabled={actionsDisabled}
        >
          Archive
        </Button>
      </>
    );
  };

  /* ================= INLINE EDIT FORM ================= */

  const renderInlineEditForm = (product: Product, mobile = false) => {
    if (formMode !== "edit" || editingProduct?.id !== product.id) {
      return null;
    }

    return (
      <div
        className={
          mobile
            ? "border-t border-(--color-border) bg-(--color-surface-muted)/30 p-4"
            : "border-b border-(--color-border) bg-(--color-surface-muted)/30 px-4 py-4 sm:px-6"
        }
      >
        <div className={mobile ? "" : "mx-auto max-w-4xl"}>

          <ProductForm
            key={editingProduct.id}
            categories={categories}
            product={editingProduct}
            submitting={formSubmitting}
            submitError={formError}
            onSubmit={handleProductSubmit}
            onCancel={handleCancelProductForm}
          />
        </div>
      </div>
    );
  };

  /* ================= RENDER ================= */

  return (
    <PageContainer className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <PageHeader
            title="Catalogue Management"
            className="mb-0"
          />

          <p className="mt-2 text-sm text-(--color-text-muted)">
            Manage your products, categories and catalogue availability.
          </p>
        </div>

        <Button
          onClick={handleCreateProduct}
          disabled={actionsDisabled}
          className="shrink-0"
        >
          <Plus size={17} aria-hidden="true" />
          Add product
        </Button>
      </div>

      {/* Notifications */}
      {actionError && <Alert message={actionError} variant="error" />}
      {actionSuccess && <Alert message={actionSuccess} variant="success" />}

      {/* Product creation */}
      {formMode === "create" && (
        <section className="rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-4 sm:p-5">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">
            Add a product
          </h2>

          <ProductForm
            key="new-product"
            categories={categories}
            submitting={formSubmitting}
            submitError={formError}
            onSubmit={handleProductSubmit}
            onCancel={handleCancelProductForm}
          />
        </section>
      )}

      {/* Catalogue filters */}
      <section className="rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-4 sm:p-5">
        <div className="mb-4">
          <p className="text-xs text-(--color-text-muted)">
            {pagination?.count ?? 0} products in the catalogue
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Input
            label="Search products"
            name="search"
            placeholder="Search by product name..."
            value={filters.search}
            onChange={(event) => updateFilter("search", event.target.value)}
          />

          <Select
            label="Category"
            name="category"
            value={filters.category}
            onChange={(event) => updateFilter("category", event.target.value)}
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
            onChange={(event) => updateFilter("status", event.target.value)}
          >
            <option value="all">All products</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </Select>
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end">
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

      {/* Bulk product actions */}
      {selectedProductIds.length > 0 && (
        <section className="flex flex-col gap-4 rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 sm:max-w-[18rem]">
            <p className="text-sm font-semibold">
              {selectedProductIds.length} selected
            </p>
            <p className="mt-1 text-xs text-(--color-text-muted)">
              Bulk actions apply to the selected products on this page.
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-nowrap sm:shrink-0">
            <Button
              variant="success"
              className="w-full whitespace-nowrap sm:w-auto"
              onClick={() => handleBulkLifecycleChange("activate")}
              disabled={
                actionsDisabled ||
                selectedProducts.every(
                  (product) => product.is_archived || product.is_active
                )
              }
            >
              Activate
            </Button>

            <Button
              variant="danger"
              className="w-full whitespace-nowrap sm:w-auto"
              onClick={() => handleBulkLifecycleChange("deactivate")}
              disabled={
                actionsDisabled ||
                selectedProducts.every(
                  (product) => product.is_archived || !product.is_active
                )
              }
            >
              Deactivate
            </Button>

            <Button
              variant="warning"
              className="col-span-2 w-full whitespace-nowrap sm:col-span-1 sm:w-auto"
              onClick={() => handleBulkLifecycleChange("archive")}
              disabled={
                actionsDisabled ||
                selectedProducts.every((product) => product.is_archived)
              }
            >
              Archive
            </Button>

            <Button
              variant="secondary"
              className="col-span-2 w-full whitespace-nowrap sm:col-span-1 sm:w-auto"
              onClick={() => setSelectedProductIds([])}
              disabled={bulkProcessing}
            >
              Clear selection
            </Button>
          </div>
        </section>
      )}

      {/* Product catalogue */}
      <section className="overflow-hidden rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface)">
        {loading ? (
          <LoadingState message="Loading product catalogue..." />
        ) : error ? (
          <div className="p-5 sm:p-6">
            <ErrorState title="Unable to load products" message={error} />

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
                      console.error("Failed to reload products:", error);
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
              <table className="w-full min-w-[1250px] text-left">
                <thead className="border-b border-(--color-border) bg-(--color-surface-muted)">
                  <tr>
                    <th className="w-12 px-5 py-4">
                      <input
                        type="checkbox"
                        aria-label="Select all visible products"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllProducts}
                        className="h-4 w-4 accent-(--color-accent)"
                      />
                    </th>
                    {[
                      "Product",
                      "Category",
                      "Variants",
                      "Available stock",
                      "Status",
                      "Actions",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className={`px-6 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted) ${
                          heading === "Actions" ? "w-[360px] text-right" : ""
                        }`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-(--color-border)">
                  {products.map((product) => {
                    const image = getProductImage(product);
                    const category = categories.find(
                      (item) => item.id === product.category
                    );

                    return (
                      <>
                        <tr
                          key={product.id}
                          className={`transition-colors hover:bg-(--color-surface-muted)/60 ${
                            selectedProductIds.includes(product.id)
                              ? "bg-(--color-surface-muted)/40"
                              : ""
                          }`}
                        >
                          <td className="px-5 py-4">
                            <input
                              type="checkbox"
                              aria-label={`Select ${product.name}`}
                              checked={selectedProductIds.includes(product.id)}
                              onChange={() => toggleProductSelection(product.id)}
                              className="h-4 w-4 accent-(--color-accent)"
                            />
                          </td>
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
                            <div className="flex flex-nowrap items-center justify-end gap-2">
                              {renderProductActions(product)}
                            </div>
                          </td>
                        </tr>

                        {formMode === "edit" &&
                          editingProduct?.id === product.id && (
                            <tr key={`edit-${product.id}`}>
                              <td colSpan={7} className="p-0">
                                {renderInlineEditForm(product)}
                              </td>
                            </tr>
                          )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile product cards */}
            <div className="divide-y divide-(--color-border) md:hidden">
              <div className="flex items-center gap-3 bg-(--color-surface-muted) px-4 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all visible products"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAllProducts}
                  className="h-4 w-4 accent-(--color-accent)"
                />
                <span className="text-xs font-medium text-(--color-text-muted)">
                  Select all products on this page
                </span>
              </div>
              {products.map((product) => {
                const image = getProductImage(product);
                const category = categories.find(
                  (item) => item.id === product.category
                );

                return (
                  <div key={product.id}>
                    <article
                      className={`space-y-4 p-4 ${
                        selectedProductIds.includes(product.id)
                          ? "bg-(--color-surface-muted)/40"
                          : ""
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${product.name}`}
                          checked={selectedProductIds.includes(product.id)}
                          onChange={() => toggleProductSelection(product.id)}
                          className="mt-4 h-4 w-4 shrink-0 accent-(--color-accent)"
                        />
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
                        {renderProductActions(product, true)}
                      </div>
                    </article>

                    {formMode === "edit" &&
                      editingProduct?.id === product.id &&
                      renderInlineEditForm(product, true)}
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-4 border-t border-(--color-border) px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-(--color-text-muted)">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, pagination?.count ?? 0)}
                {" of "}
                {pagination?.count ?? 0} products
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setLoading(true);
                    setSelectedProductIds([]);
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
                    setSelectedProductIds([]);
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