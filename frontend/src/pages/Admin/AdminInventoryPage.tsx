// frontend/src/pages/Admin/AdminInventoryPage.tsx

import { useCallback, useEffect, useMemo, useState } from "react";

import { productService } from "../../services/productService";

import type {
  InventoryAlert,
  Product,
  ProductSettings,
  ProductVariant,
} from "../../types/product";

import PageHeader from "../../components/common/PageHeader";
import PageContainer from "../../components/common/PageContainer";
import LoadingState from "../../components/common/LoadingState";
import Alert from "../../components/common/Alert";
import Button from "../../components/common/Button";

type StockFilter =
  | "all"
  | "in_stock"
  | "low_stock"
  | "out_of_stock";

type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

interface InventoryVariant extends ProductVariant {
  productName: string;
}

interface MetricCardProps {
  title: string;
  value: number;
  description: string;
}

const PAGE_SIZE = 10;

const inputClasses = `
  min-h-11 w-full rounded-xl
  border border-(--color-border)
  bg-(--color-background)
  px-4 py-2.5
  text-sm text-(--color-text)
  outline-none transition-colors
  placeholder:text-(--color-text-muted)
  focus:border-(--color-accent)
  focus:ring-2 focus:ring-(--color-accent)/20
  disabled:cursor-not-allowed
  disabled:opacity-60
`;

function MetricCard({
  title,
  value,
  description,
}: MetricCardProps) {
  return (
    <article
      className="
        flex min-w-0 flex-col justify-between
        rounded-2xl
        border border-(--color-border)
        bg-(--color-surface)
        p-4 sm:p-6
      "
    >
      <p className="text-sm font-medium text-(--color-text-muted)">
        {title}
      </p>

      <p className="mt-4 break-words text-3xl font-bold tracking-tight sm:text-4xl">
        {value.toLocaleString("en-GB")}
      </p>

      <p className="mt-3 text-xs leading-5 text-(--color-text-muted) sm:text-sm">
        {description}
      </p>
    </article>
  );
}

function formatCurrency(price: string) {
  const value = Number(price);

  if (!Number.isFinite(value)) return price;

  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(value);
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function getStockStatus(
  variant: ProductVariant
): StockFilter {
  if (variant.available_stock === 0) {
    return "out_of_stock";
  }

  if (variant.is_low_stock) {
    return "low_stock";
  }

  return "in_stock";
}

function getStockLabel(status: StockFilter) {
  switch (status) {
    case "in_stock":
      return "In stock";
    case "low_stock":
      return "Low stock";
    case "out_of_stock":
      return "Out of stock";
    default:
      return "";
  }
}

function getStockColour(status: StockFilter) {
  switch (status) {
    case "in_stock":
      return "text-(--color-success)";
    case "low_stock":
      return "text-(--color-warning)";
    case "out_of_stock":
      return "text-(--color-error)";
    default:
      return "text-(--color-text-muted)";
  }
}

function getAlertStatusLabel(status: AlertStatus) {
  switch (status) {
    case "OPEN":
      return "Open";
    case "ACKNOWLEDGED":
      return "Acknowledged";
    case "RESOLVED":
      return "Resolved";
  }
}

function getErrorMessage(error: unknown, fallback: string) {
  if (
    error &&
    typeof error === "object" &&
    "response" in error
  ) {
    const response = (
      error as {
        response?: {
          data?: {
            detail?: string;
            message?: string;
          };
        };
      }
    ).response;

    return (
      response?.data?.detail ||
      response?.data?.message ||
      fallback
    );
  }

  return fallback;
}

export default function AdminInventoryPage() {
  const [variants, setVariants] = useState<InventoryVariant[]>([]);
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);
  const [settings, setSettings] = useState<ProductSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] =
    useState<StockFilter>("all");
  const [alertFilter, setAlertFilter] =
    useState<AlertStatus | "ALL">("OPEN");

  const [page, setPage] = useState(1);

  const [adjustingId, setAdjustingId] = useState<number | null>(null);
  const [stockDraft, setStockDraft] = useState("");
  const [savingStock, setSavingStock] = useState(false);

  const [savingAlertId, setSavingAlertId] = useState<number | null>(null);

  const [thresholdDraft, setThresholdDraft] = useState("10");
  const [editingSettings, setEditingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  /* =========================================================
     LOAD INVENTORY
  ========================================================= */

  const loadProducts = useCallback(async () => {
    let currentPage = 1;
    let hasNextPage = true;

    const products: Product[] = [];

    while (hasNextPage) {
      const response = await productService.getCatalogueProducts({
        page: currentPage,
      });

      products.push(...response.results);

      hasNextPage = Boolean(response.next);
      currentPage += 1;
    }

    return products.flatMap((product) =>
      (product.variants ?? []).map((variant) => ({
        ...variant,
        productName: product.name,
      }))
    );
  }, []);

  const loadAlerts = useCallback(async () => {
    let currentPage = 1;
    let hasNextPage = true;

    const results: InventoryAlert[] = [];

    while (hasNextPage) {
      const response = await productService.getInventoryAlerts({
        ...(alertFilter !== "ALL"
          ? { status: alertFilter }
          : {}),
        page: currentPage,
      });

      results.push(...response.results);

      hasNextPage = Boolean(response.next);
      currentPage += 1;
    }

    return results;
  }, [alertFilter]);

  useEffect(() => {
    let cancelled = false;

    const loadInventory = async () => {
      setLoading(true);
      setError("");

      try {
        const [productData, settingsData] = await Promise.all([
          loadProducts(),
          productService.getProductSettings(),
        ]);

        if (cancelled) return;

        setVariants(productData);
        setSettings(settingsData);
        setThresholdDraft(
          String(settingsData.low_stock_threshold)
        );
      } catch (error) {
        console.error("Failed to load inventory:", error);

        if (!cancelled) {
          setError(
            getErrorMessage(
              error,
              "Unable to load inventory information."
            )
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadInventory();

    return () => {
      cancelled = true;
    };
  }, [loadProducts]);

  useEffect(() => {
    let cancelled = false;

    const loadInventoryAlerts = async () => {
      try {
        const data = await loadAlerts();

        if (!cancelled) {
          setAlerts(data);
        }
      } catch (error) {
        console.error("Failed to load inventory alerts:", error);

        if (!cancelled) {
          setActionError(
            getErrorMessage(
              error,
              "Unable to load inventory alerts."
            )
          );
        }
      }
    };

    void loadInventoryAlerts();

    return () => {
      cancelled = true;
    };
  }, [loadAlerts]);

  /* =========================================================
     INVENTORY STATISTICS
  ========================================================= */

  const inventoryStats = useMemo(() => {
    const totalVariants = variants.length;

    const outOfStock = variants.filter(
      (variant) => variant.available_stock === 0
    ).length;

    const lowStock = variants.filter(
      (variant) => variant.is_low_stock
    ).length;

    const inStock = totalVariants - outOfStock - lowStock;

    const totalAvailableStock = variants.reduce(
      (total, variant) =>
        total + variant.available_stock,
      0
    );

    return {
      totalVariants,
      inStock,
      lowStock,
      outOfStock,
      totalAvailableStock,
    };
  }, [variants]);

  const filteredVariants = useMemo(() => {
    const query = search.trim().toLowerCase();

    return variants.filter((variant) => {
      const matchesSearch =
        !query ||
        variant.productName.toLowerCase().includes(query) ||
        variant.name.toLowerCase().includes(query);

      const matchesStock =
        stockFilter === "all" ||
        getStockStatus(variant) === stockFilter;

      return matchesSearch && matchesStock;
    });
  }, [variants, search, stockFilter]);

  const totalPages = Math.ceil(
    filteredVariants.length / PAGE_SIZE
  );

  const paginatedVariants = filteredVariants.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const activeAlerts = alerts.filter(
    (alert) =>
      alert.status === "OPEN" ||
      alert.status === "ACKNOWLEDGED"
  ).length;

  /* =========================================================
     STOCK ADJUSTMENT
  ========================================================= */

  const openStockAdjustment = (variant: InventoryVariant) => {
    setAdjustingId(variant.id);
    setStockDraft(String(variant.stock));
    setActionError("");
    setActionSuccess("");
  };

  const cancelStockAdjustment = () => {
    if (savingStock) return;

    setAdjustingId(null);
    setStockDraft("");
  };

  const handleStockAdjustment = async (variantId: number) => {
    const stock = Number(stockDraft);

    if (
      stockDraft.trim() === "" ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      setActionError(
        "Enter a valid non-negative whole number."
      );
      return;
    }

    setSavingStock(true);
    setActionError("");
    setActionSuccess("");

    try {
      const updatedVariant =
        await productService.adjustVariantStock(
          variantId,
          stock
        );

      setVariants((current) =>
        current.map((variant) =>
          variant.id === variantId
            ? { ...variant, ...updatedVariant }
            : variant
        )
      );

      setAdjustingId(null);
      setStockDraft("");

      setActionSuccess(
        "Stock quantity updated successfully."
      );

      const updatedAlerts = await loadAlerts();
      setAlerts(updatedAlerts);
    } catch (error) {
      console.error("Stock adjustment failed:", error);

      setActionError(
        getErrorMessage(
          error,
          "Unable to update stock quantity."
        )
      );
    } finally {
      setSavingStock(false);
    }
  };

  /* =========================================================
     ALERT ACTIONS
  ========================================================= */

  const handleAlertAction = async (
    alert: InventoryAlert,
    action: "acknowledge" | "resolve"
  ) => {
    setSavingAlertId(alert.id);
    setActionError("");
    setActionSuccess("");

    try {
      if (action === "acknowledge") {
        await productService.acknowledgeInventoryAlert(
          alert.id
        );
      } else {
        await productService.resolveInventoryAlert(
          alert.id
        );
      }

      const updatedAlerts = await loadAlerts();
      setAlerts(updatedAlerts);

      setActionSuccess(
        action === "acknowledge"
          ? "Alert acknowledged successfully."
          : "Alert resolved successfully."
      );
    } catch (error) {
      console.error("Inventory alert action failed:", error);

      setActionError(
        getErrorMessage(
          error,
          "Unable to update inventory alert."
        )
      );
    } finally {
      setSavingAlertId(null);
    }
  };

  /* =========================================================
     INVENTORY SETTINGS
  ========================================================= */

  const handleSettingsEdit = () => {
    setThresholdDraft(
      String(settings?.low_stock_threshold ?? 10)
    );
    setEditingSettings(true);
    setActionError("");
    setActionSuccess("");
  };

  const handleSettingsCancel = () => {
    setThresholdDraft(
      String(settings?.low_stock_threshold ?? 10)
    );
    setEditingSettings(false);
  };

  const handleSettingsSave = async () => {
    const threshold = Number(thresholdDraft);

    if (
      thresholdDraft.trim() === "" ||
      !Number.isInteger(threshold) ||
      threshold < 0
    ) {
      setActionError(
        "Enter a valid non-negative whole number."
      );
      return;
    }

    setSavingSettings(true);
    setActionError("");
    setActionSuccess("");

    try {
      const updatedSettings =
        await productService.updateProductSettings({
          low_stock_threshold: threshold,
        });

      setSettings(updatedSettings);
      setThresholdDraft(
        String(updatedSettings.low_stock_threshold)
      );

      setEditingSettings(false);

      const updatedVariants = await loadProducts();
      setVariants(updatedVariants);

      const updatedAlerts = await loadAlerts();
      setAlerts(updatedAlerts);

      setActionSuccess(
        "Inventory settings updated successfully."
      );
    } catch (error) {
      console.error("Inventory settings update failed:", error);

      setActionError(
        getErrorMessage(
          error,
          "Unable to update inventory settings."
        )
      );
    } finally {
      setSavingSettings(false);
    }
  };

  /* =========================================================
     LOADING AND ERROR STATES
  ========================================================= */

  if (loading) {
    return (
      <LoadingState
        message="Loading inventory..."
        fullPage
      />
    );
  }

  if (error) {
    return (
      <PageContainer>
        <PageHeader
          title="Inventory Management"
          className="mb-6"
        />

        <Alert message={error} />
      </PageContainer>
    );
  }

  /* =========================================================
     PAGE
  ========================================================= */

  return (
    <PageContainer>
      <div className="mb-8">
        <PageHeader
          title="Inventory Management"
          className="mb-0"
        />

        <p className="mt-2 text-sm text-(--color-text-muted)">
          Monitor stock levels, manage adjustments and review inventory alerts.
        </p>
      </div>

      {(actionError || actionSuccess) && (
        <div className="mb-6">
          <Alert
            message={actionError || actionSuccess}
          />
        </div>
      )}

      {/* INVENTORY OVERVIEW */}

      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
          Inventory Overview
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard
            title="Total Variants"
            value={inventoryStats.totalVariants}
            description="Across the product catalogue"
          />

          <MetricCard
            title="In Stock"
            value={inventoryStats.inStock}
            description={`${inventoryStats.totalAvailableStock.toLocaleString("en-GB")} available units`}
          />

          <MetricCard
            title="Low Stock"
            value={inventoryStats.lowStock}
            description="Available stock at or below threshold"
          />

          <MetricCard
            title="Out of Stock"
            value={inventoryStats.outOfStock}
            description="No available units"
          />
        </div>
      </section>

      {/* PRODUCT INVENTORY */}

      <section className="mt-10">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">
            Product Inventory
          </h2>

          <p className="mt-1 text-sm text-(--color-text-muted)">
            {filteredVariants.length.toLocaleString("en-GB")} variants
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-surface)">
          {/* FILTERS */}

          <div className="grid gap-4 border-b border-(--color-border) p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <label
                htmlFor="inventory-search"
                className="mb-2 block text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
              >
                Search Inventory
              </label>

              <input
                id="inventory-search"
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search product or variant..."
                className={inputClasses}
              />
            </div>

            <div>
              <label
                htmlFor="stock-filter"
                className="mb-2 block text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
              >
                Stock Status
              </label>

              <select
                id="stock-filter"
                value={stockFilter}
                onChange={(event) => {
                  setStockFilter(
                    event.target.value as StockFilter
                  );
                  setPage(1);
                }}
                className={inputClasses}
              >
                <option value="all">All stock levels</option>
                <option value="in_stock">In stock</option>
                <option value="low_stock">Low stock</option>
                <option value="out_of_stock">Out of stock</option>
              </select>
            </div>
          </div>

          {filteredVariants.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-medium">
                {variants.length === 0
                  ? "No product variants found."
                  : "No variants match your filters."}
              </p>

              <p className="mt-2 text-sm text-(--color-text-muted)">
                Try changing your search or stock status filter.
              </p>
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left">
                  <thead className="border-b border-(--color-border) bg-(--color-surface-muted)">
                    <tr>
                      {[
                        "Product / Variant",
                        "Price",
                        "Stock",
                        "Reserved",
                        "Available",
                        "Status",
                        "Action",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="whitespace-nowrap px-5 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-(--color-border)">
                    {paginatedVariants.map((variant) => {
                      const status = getStockStatus(variant);
                      const isAdjusting =
                        adjustingId === variant.id;

                      return (
                        <tr
                          key={variant.id}
                          className="transition-colors hover:bg-(--color-surface-muted)/50"
                        >
                          <td className="px-5 py-4">
                            <p className="text-sm font-semibold">
                              {variant.productName}
                            </p>

                            <p className="mt-1 text-sm font-medium text-(--color-text)">
                              {variant.name}
                            </p>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-sm tabular-nums">
                            {formatCurrency(variant.price)}
                          </td>

                          <td className="px-5 py-4 text-sm tabular-nums">
                            {variant.stock}
                          </td>

                          <td className="px-5 py-4 text-sm tabular-nums">
                            {variant.reserved_stock}
                          </td>

                          <td className="px-5 py-4 text-sm tabular-nums">
                            {variant.available_stock}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`whitespace-nowrap text-sm font-medium ${getStockColour(status)}`}
                            >
                              {getStockLabel(status)}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            {isAdjusting ? (
                              <div className="flex min-w-56 items-center gap-2">
                                <input
                                  type="number"
                                  min="0"
                                  value={stockDraft}
                                  onChange={(event) =>
                                    setStockDraft(event.target.value)
                                  }
                                  aria-label={`New stock for ${variant.productName} ${variant.name}`}
                                  className={`${inputClasses} w-24`}
                                />

                                <Button
                                  onClick={() =>
                                    handleStockAdjustment(variant.id)
                                  }
                                  disabled={savingStock}
                                >
                                  Save
                                </Button>

                                <Button
                                  variant="secondary"
                                  onClick={cancelStockAdjustment}
                                  disabled={savingStock}
                                >
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="secondary"
                                onClick={() =>
                                  openStockAdjustment(variant)
                                }
                                disabled={
                                  savingStock ||
                                  adjustingId !== null
                                }
                              >
                                Adjust stock
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE INVENTORY CARDS */}

              <div className="divide-y divide-(--color-border) md:hidden">
                {paginatedVariants.map((variant) => {
                  const status = getStockStatus(variant);
                  const isAdjusting =
                    adjustingId === variant.id;

                  return (
                    <article
                      key={variant.id}
                      className="space-y-4 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-semibold">
                            {variant.productName}
                          </h3>

                          <p className="mt-1 text-sm font-medium text-(--color-text)">
                            {variant.name}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 text-xs font-semibold ${getStockColour(status)}`}
                        >
                          {getStockLabel(status)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl bg-(--color-surface-muted) p-4">
                        <div>
                          <p className="text-xs text-(--color-text-muted)">
                            Price
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {formatCurrency(variant.price)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-(--color-text-muted)">
                            Stock
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {variant.stock}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-(--color-text-muted)">
                            Reserved
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {variant.reserved_stock}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-(--color-text-muted)">
                            Available
                          </p>
                          <p className="mt-1 text-sm font-medium">
                            {variant.available_stock}
                          </p>
                        </div>
                      </div>

                      {isAdjusting ? (
                        <div className="space-y-3">
                          <input
                            type="number"
                            min="0"
                            value={stockDraft}
                            onChange={(event) =>
                              setStockDraft(event.target.value)
                            }
                            aria-label="New stock quantity"
                            className={inputClasses}
                          />

                          <div className="flex gap-2">
                            <Button
                              className="flex-1"
                              onClick={() =>
                                handleStockAdjustment(variant.id)
                              }
                              disabled={savingStock}
                            >
                              Save
                            </Button>

                            <Button
                              className="flex-1"
                              variant="secondary"
                              onClick={cancelStockAdjustment}
                              disabled={savingStock}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          className="w-full"
                          variant="secondary"
                          onClick={() =>
                            openStockAdjustment(variant)
                          }
                          disabled={
                            savingStock ||
                            adjustingId !== null
                          }
                        >
                          Adjust stock
                        </Button>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* PAGINATION */}

              <div className="flex flex-col gap-3 border-t border-(--color-border) px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-(--color-text-muted)">
                  Showing {(page - 1) * PAGE_SIZE + 1}–
                  {Math.min(
                    page * PAGE_SIZE,
                    filteredVariants.length
                  )}{" "}
                  of {filteredVariants.length} variants
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setPage((current) => current - 1)
                    }
                    disabled={page <= 1}
                  >
                    Previous
                  </Button>

                  <span className="px-2 text-xs tabular-nums text-(--color-text-muted)">
                    {page} / {Math.max(totalPages, 1)}
                  </span>

                  <Button
                    variant="secondary"
                    onClick={() =>
                      setPage((current) => current + 1)
                    }
                    disabled={page >= totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* INVENTORY ALERTS */}

      <section className="mt-10">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              Inventory Alerts
            </h2>

            <p className="mt-1 text-sm text-(--color-text-muted)">
              {activeAlerts} active alerts
            </p>
          </div>

          <div className="w-full sm:w-56">
            <label
              htmlFor="alert-filter"
              className="mb-2 block text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
            >
              Alert Status
            </label>

            <select
              id="alert-filter"
              value={alertFilter}
              onChange={(event) =>
                setAlertFilter(
                  event.target.value as AlertStatus | "ALL"
                )
              }
              className={inputClasses}
            >
              <option value="OPEN">Open</option>
              <option value="ACKNOWLEDGED">
                Acknowledged
              </option>
              <option value="RESOLVED">Resolved</option>
              <option value="ALL">All statuses</option>
            </select>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-surface)">
          {alerts.length === 0 ? (
            <p className="p-6 text-sm text-(--color-text-muted)">
              No inventory alerts found.
            </p>
          ) : (
            <div className="divide-y divide-(--color-border)">
              {alerts.map((alert) => (
                <article
                  key={alert.id}
                  className="
                    flex flex-col justify-between gap-4
                    p-4 sm:flex-row sm:items-center sm:p-5
                  "
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {alert.product_name}
                    </p>

                    <p className="mt-1 text-sm font-medium text-(--color-text)">
                      {alert.variant_name}
                    </p>

                    <p
                      className={`mt-2 text-sm font-medium ${
                        alert.alert_type === "OUT_OF_STOCK"
                          ? "text-(--color-error)"
                          : "text-(--color-warning)"
                      }`}
                    >
                      {alert.alert_type === "OUT_OF_STOCK"
                        ? "Out of stock"
                        : "Low stock"}
                    </p>

                    <p className="mt-2 text-xs text-(--color-text-muted)">
                      Created: {formatDate(alert.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span className="mr-1 text-xs font-medium text-(--color-text-muted)">
                      {getAlertStatusLabel(alert.status)}
                    </span>

                    {alert.status === "OPEN" && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          handleAlertAction(
                            alert,
                            "acknowledge"
                          )
                        }
                        disabled={savingAlertId === alert.id}
                      >
                        Acknowledge
                      </Button>
                    )}

                    {(alert.status === "OPEN" ||
                      alert.status === "ACKNOWLEDGED") && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          handleAlertAction(alert, "resolve")
                        }
                        disabled={savingAlertId === alert.id}
                      >
                        Resolve
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* INVENTORY SETTINGS */}

      <section className="mt-10">
        <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-5 sm:p-6">
          <h2 className="text-lg font-semibold">
            Inventory Settings
          </h2>

          <p className="mt-1 text-sm text-(--color-text-muted)">
            Configure the global low-stock threshold for all product variants.
          </p>

          <div className="mt-6">
            <label
              htmlFor="low-stock-threshold"
              className="mb-2 block text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
            >
              Low-stock threshold
            </label>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <input
                id="low-stock-threshold"
                type="number"
                min="0"
                step="1"
                value={thresholdDraft}
                disabled={!editingSettings || savingSettings}
                onChange={(event) =>
                  setThresholdDraft(event.target.value)
                }
                className={inputClasses}
              />

              {!editingSettings ? (
                <Button
                  className="sm:min-w-28"
                  onClick={handleSettingsEdit}
                >
                  Edit
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    className="sm:min-w-28"
                    onClick={handleSettingsSave}
                    disabled={savingSettings}
                  >
                    {savingSettings ? "Saving..." : "Save"}
                  </Button>

                  <Button
                    className="sm:min-w-28"
                    variant="secondary"
                    onClick={handleSettingsCancel}
                    disabled={savingSettings}
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>

            <p className="mt-4 text-xs text-(--color-text-muted)">
              Current global threshold:{" "}
              <span className="font-semibold text-(--color-text)">
                {settings?.low_stock_threshold ?? 10} units
              </span>
            </p>
          </div>
        </div>
      </section>
    </PageContainer>
  );
}