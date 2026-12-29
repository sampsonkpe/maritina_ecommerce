// frontend/src/pages/Admin/AdminCustomersPage.tsx

import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Eye,
  Pencil,
  UserRound,
} from "lucide-react";
import axios from "axios";

import { customerService } from "../../services/customerService";
import CustomerForm from "../../components/admin/CustomerForm";
import CustomerDetailsModal from "../../components/admin/CustomerDetailsModal";

import type {
  Customer,
  CustomerDetail,
  CustomerListParams,
  CreateCustomerPayload,
  UpdateCustomerPayload,
  PaginatedCustomers,
} from "../../types/customer";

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

interface CustomerFilters {
  search: string;
  status: string;
}

type CustomerStatusAction = "activate" | "deactivate";

const INITIAL_FILTERS: CustomerFilters = {
  search: "",
  status: "all",
};

const PAGE_SIZE = 10;

/* ================= HELPERS ================= */

function getActionError(error: unknown): string {
  const fallback =
    "We couldn't complete this action. Please try again.";

  if (!axios.isAxiosError(error)) return fallback;

  const data = error.response?.data;

  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (typeof data !== "object") return fallback;

  const response = data as Record<string, unknown>;

  if (typeof response.detail === "string") return response.detail;
  if (typeof response.message === "string") return response.message;
  if (typeof response.error === "string") return response.error;

  const extractMessages = (value: unknown): string[] => {
    if (typeof value === "string") return [value];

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

function formatAmount(value: string | number) {
  const amount = Number(value);

  return new Intl.NumberFormat("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(date);
}

function getCustomerInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function CustomerStatus({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        active
          ? "bg-(--color-success)/10 text-(--color-success)"
          : "bg-(--color-text-muted)/10 text-(--color-text-muted)"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active
            ? "bg-(--color-success)"
            : "bg-(--color-text-muted)"
        }`}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function VerificationStatus({
  verified,
}: {
  verified: boolean;
}) {
  return (
    <span
      className={`text-xs font-medium ${
        verified
          ? "text-(--color-success)"
          : "text-(--color-text-muted)"
      }`}
    >
      {verified ? "Verified" : "Unverified"}
    </span>
  );
}

/* ================= PAGE ================= */

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pagination, setPagination] =
    useState<PaginatedCustomers | null>(null);

  const [filters, setFilters] =
    useState<CustomerFilters>(INITIAL_FILTERS);

  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const [formMode, setFormMode] =
    useState<"create" | "edit" | null>(null);

  const [editingCustomer, setEditingCustomer] =
    useState<Customer | null>(null);

  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerDetail | null>(null);

  const [loadingCustomerId, setLoadingCustomerId] =
    useState<number | null>(null);

  const [customerDetailLoading, setCustomerDetailLoading] =
    useState(false);

  const [customerDetailError, setCustomerDetailError] =
    useState("");

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [processingIds, setProcessingIds] = useState<number[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  /* ================= DATA LOADING ================= */

  const buildCustomerParams = useCallback(
    (targetPage = page): CustomerListParams => {
      const params: CustomerListParams = {
        page: targetPage,
        page_size: PAGE_SIZE,
        ordering: "-created_at",
      };

      if (filters.search.trim()) {
        params.search = filters.search.trim();
      }

      if (filters.status === "active") {
        params.active = true;
      } else if (filters.status === "inactive") {
        params.active = false;
      }

      return params;
    },
    [filters, page]
  );

  const loadCustomers = useCallback(async () => {
    return customerService.getCustomers(buildCustomerParams());
  }, [buildCustomerParams]);

  useEffect(() => {
    let cancelled = false;

    loadCustomers()
      .then((data) => {
        if (cancelled) return;

        setCustomers(data.results);
        setPagination(data);
        setError("");
        setSelectedIds([]);
      })
      .catch((loadError) => {
        if (cancelled) return;

        console.error("Failed to load customers:", loadError);

        setError(
          "We couldn't load the customer directory. Please try again."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadCustomers]);

  /* ================= FILTERS ================= */

  const updateFilter = (
    key: keyof CustomerFilters,
    value: string
  ) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
    }));

    setPage(1);
    setLoading(true);
    setError("");
    setSelectedIds([]);
    setActionError("");
    setActionSuccess("");
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
    setLoading(true);
    setError("");
    setSelectedIds([]);
    setActionError("");
    setActionSuccess("");
  };

  const hasFilters =
    filters.search !== "" ||
    filters.status !== "all";

  /* ================= CUSTOMER DETAILS ================= */

  const handleViewCustomer = async (customer: Customer) => {
    setSelectedCustomer(null);
    setCustomerDetailError("");
    setCustomerDetailLoading(true);
    setLoadingCustomerId(customer.id);

    try {
      const details = await customerService.getCustomer(customer.id);

      setSelectedCustomer(details);
    } catch (detailError) {
      console.error("Failed to load customer details:", detailError);

      setCustomerDetailError(getActionError(detailError));
    } finally {
      setCustomerDetailLoading(false);
      setLoadingCustomerId(null);
    }
  };

  const handleCloseDetails = () => {
    if (customerDetailLoading) return;

    setSelectedCustomer(null);
    setCustomerDetailError("");
  };

  /* ================= CUSTOMER FORMS ================= */

  const handleCreateCustomer = () => {
    setEditingCustomer(null);
    setFormMode("create");
    setFormError("");
    setActionError("");
    setActionSuccess("");
  };

  const handleEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormMode("edit");
    setFormError("");
    setActionError("");
    setActionSuccess("");
  };

  const handleCancelForm = () => {
    if (formSubmitting) return;

    setFormMode(null);
    setEditingCustomer(null);
    setFormError("");
  };

  const handleCustomerSubmit = async (
    payload: CreateCustomerPayload | UpdateCustomerPayload
  ) => {
    setFormSubmitting(true);
    setFormError("");
    setActionError("");
    setActionSuccess("");

    try {
      if (formMode === "create") {
        await customerService.createCustomer(
          payload as CreateCustomerPayload
        );

        setActionSuccess(
          "Customer account created successfully."
        );
      } else if (formMode === "edit" && editingCustomer) {
        await customerService.updateCustomer(
          editingCustomer.id,
          payload as UpdateCustomerPayload
        );

        setActionSuccess(
          `${editingCustomer.full_name}'s account was updated successfully.`
        );
      } else {
        throw new Error("No customer operation was selected.");
      }

      setFormMode(null);
      setEditingCustomer(null);
      setPage(formMode === "create" ? 1 : page);

      const targetPage = formMode === "create" ? 1 : page;

      const data = await customerService.getCustomers(
        buildCustomerParams(targetPage)
      );

      setCustomers(data.results);
      setPagination(data);
      setSelectedIds([]);
      setError("");
    } catch (submitError) {
      console.error("Customer save failed:", submitError);

      const message = getActionError(submitError);
      setFormError(message);

      throw submitError;
    } finally {
      setFormSubmitting(false);
    }
  };

  /* ================= ACCOUNT STATUS ================= */

  const handleStatusChange = async (
    customer: Customer,
    action: CustomerStatusAction
  ) => {
    const isActive = action === "activate";

    const confirmation = isActive
      ? `Activate ${customer.full_name}'s account?`
      : `Deactivate ${customer.full_name}'s account?`;

    if (!window.confirm(confirmation)) return;

    setProcessingIds((current) => [...current, customer.id]);
    setActionError("");
    setActionSuccess("");

    try {
      await customerService.updateCustomerStatuses({
        customer_ids: [customer.id],
        is_active: isActive,
      });

      setActionSuccess(
        `${customer.full_name}'s account has been ${
          isActive ? "activated" : "deactivated"
        }.`
      );

      setLoading(true);
      const data = await loadCustomers();

      setCustomers(data.results);
      setPagination(data);
      setSelectedIds([]);
    } catch (statusError) {
      console.error("Customer status update failed:", statusError);
      setActionError(getActionError(statusError));
    } finally {
      setLoading(false);
      setProcessingIds((current) =>
        current.filter((id) => id !== customer.id)
      );
    }
  };

  /* ================= BULK SELECTION ================= */

  const visibleCustomerIds = customers.map(
    (customer) => customer.id
  );

  const allVisibleSelected =
    visibleCustomerIds.length > 0 &&
    visibleCustomerIds.every((id) => selectedIds.includes(id));

  const toggleCustomerSelection = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id]
    );
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((current) =>
        current.filter((id) => !visibleCustomerIds.includes(id))
      );
    } else {
      setSelectedIds((current) =>
        Array.from(new Set([...current, ...visibleCustomerIds]))
      );
    }
  };

  const handleBulkStatusChange = async (
    action: CustomerStatusAction
  ) => {
    if (selectedIds.length === 0 || bulkProcessing) return;

    const isActive = action === "activate";

    const confirmation = isActive
      ? `Activate ${selectedIds.length} selected customer accounts?`
      : `Deactivate ${selectedIds.length} selected customer accounts?`;

    if (!window.confirm(confirmation)) return;

    setBulkProcessing(true);
    setActionError("");
    setActionSuccess("");

    try {
      const result = await customerService.updateCustomerStatuses({
        customer_ids: selectedIds,
        is_active: isActive,
      });

      setActionSuccess(
        result.detail ||
          `${result.updated_count} customer account(s) updated successfully.`
      );

      setLoading(true);
      const data = await loadCustomers();

      setCustomers(data.results);
      setPagination(data);
      setSelectedIds([]);
    } catch (bulkError) {
      console.error("Bulk customer update failed:", bulkError);
      setActionError(getActionError(bulkError));
    } finally {
      setLoading(false);
      setBulkProcessing(false);
    }
  };

  /* ================= DERIVED STATE ================= */

  const totalPages = pagination
    ? Math.ceil(pagination.count / PAGE_SIZE)
    : 0;

  const actionsDisabled =
    formSubmitting ||
    bulkProcessing ||
    processingIds.length > 0;

  const selectedCustomers = customers.filter((customer) =>
    selectedIds.includes(customer.id)
  );

  /* ================= CUSTOMER ACTIONS ================= */

  const renderCustomerActions = (
    customer: Customer,
    mobile = false
  ) => {
    const isProcessing =
      processingIds.includes(customer.id) ||
      loadingCustomerId === customer.id;

    const statusLabel = customer.is_active ? "Deactivate" : "Activate";
    const statusVariant = customer.is_active ? "danger" : "success";

    const statusButton = (
      <Button
        variant={statusVariant}
        className="w-full"
        onClick={() =>
          handleStatusChange(
            customer,
            customer.is_active ? "deactivate" : "activate"
          )
        }
        disabled={actionsDisabled || isProcessing}
      >
        {statusLabel}
      </Button>
    );

    if (isProcessing) {
      return (
        <Button variant="secondary" disabled className={mobile ? "w-full" : ""}>
          Please wait...
        </Button>
      );
    }

    if (mobile) {
      return (
        <div className="grid w-full grid-cols-2 gap-2">
          <Button
            variant="secondary"
            className="col-span-2 w-full"
            onClick={() => handleViewCustomer(customer)}
            disabled={actionsDisabled}
          >
            <Eye size={15} aria-hidden="true" />
            Details
          </Button>

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => handleEditCustomer(customer)}
            disabled={actionsDisabled}
          >
            <Pencil size={15} aria-hidden="true" />
            Edit
          </Button>

          {statusButton}
        </div>
      );
    }

    return (
      <>
        <Button
          variant="secondary"
          onClick={() => handleViewCustomer(customer)}
          disabled={actionsDisabled}
        >
          <Eye size={15} aria-hidden="true" />
          View
        </Button>

        <Button
          variant="secondary"
          onClick={() => handleEditCustomer(customer)}
          disabled={actionsDisabled}
        >
          <Pencil size={15} aria-hidden="true" />
          Edit
        </Button>

        {statusButton}
      </>
    );
  };

  /* ================= RENDER ================= */

  return (
    <PageContainer className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <PageHeader
            title="Customer Management"
            className="mb-0"
          />

          <p className="mt-2 text-sm text-(--color-text-muted)">
            Manage registered customer accounts and their activity.
          </p>
        </div>

        <Button
          onClick={handleCreateCustomer}
          disabled={actionsDisabled}
          className="shrink-0"
        >
          <Plus size={17} aria-hidden="true" />
          Add customer
        </Button>
      </div>

      {/* Notifications */}
      {actionError && (
        <Alert message={actionError} variant="error" />
      )}

      {actionSuccess && (
        <Alert message={actionSuccess} variant="success" />
      )}

      {/* Customer form */}
      {formMode && (
        <section className="rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-4 sm:p-6">
          <CustomerForm
            key={editingCustomer?.id ?? "new-customer"}
            customer={editingCustomer}
            submitting={formSubmitting}
            submitError={formError}
            onSubmit={handleCustomerSubmit}
            onCancel={handleCancelForm}
          />
        </section>
      )}

      {/* Customer directory toolbar */}
      <section className="rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-4 sm:p-5">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>

            <p className="mt-1 text-xs text-(--color-text-muted)">
              {pagination?.count ?? 0} registered customer accounts
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Input
            label="Search customers"
            name="search"
            placeholder="Name, email, phone or username..."
            value={filters.search}
            onChange={(event) =>
              updateFilter("search", event.target.value)
            }
          />

          <Select
            label="Account status"
            name="status"
            value={filters.status}
            onChange={(event) =>
              updateFilter("status", event.target.value)
            }
          >
            <option value="all">All customers</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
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

      {/* Bulk actions */}
      {selectedIds.length > 0 && (
        <section className="flex flex-col gap-4 rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold">
              {selectedIds.length} selected
            </p>

            <p className="mt-1 text-xs text-(--color-text-muted)">
              Bulk actions apply to the selected registered customers.
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-nowrap sm:shrink-0">
            <Button
              variant="success"
              className="w-full whitespace-nowrap sm:w-auto"
              onClick={() => handleBulkStatusChange("activate")}
              disabled={
                bulkProcessing ||
                selectedCustomers.every((customer) => customer.is_active)
              }
            >
              Activate
            </Button>

            <Button
              variant="danger"
              className="w-full whitespace-nowrap sm:w-auto"
              onClick={() => handleBulkStatusChange("deactivate")}
              disabled={
                bulkProcessing ||
                selectedCustomers.every((customer) => !customer.is_active)
              }
            >
              Deactivate
            </Button>

            <Button
              variant="secondary"
              className="col-span-2 w-full whitespace-nowrap sm:col-span-1 sm:w-auto"
              onClick={() => setSelectedIds([])}
              disabled={bulkProcessing}
            >
              Clear selection
            </Button>
          </div>
        </section>
      )}

      {/* Customer directory */}
      <section className="overflow-hidden rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface)">
        {loading ? (
          <LoadingState message="Loading customer directory..." />
        ) : error ? (
          <div className="p-5 sm:p-6">
            <ErrorState
              title="Unable to load customers"
              message={error}
            />

            <div className="mt-4 flex justify-center">
              <Button
                variant="secondary"
                onClick={async () => {
                  setLoading(true);

                  try {
                    const data = await loadCustomers();

                    setCustomers(data.results);
                    setPagination(data);
                    setError("");
                  } catch (reloadError) {
                    setError(getActionError(reloadError));
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                Try again
              </Button>
            </div>
          </div>
        ) : customers.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              title={
                hasFilters
                  ? "No customers match your filters."
                  : "No registered customers yet."
              }
            />
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="border-b border-(--color-border) bg-(--color-surface-muted)">
                  <tr>
                    <th className="w-12 px-5 py-4">
                      <input
                        type="checkbox"
                        aria-label="Select all visible customers"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 accent-(--color-accent)"
                      />
                    </th>

                    {[
                      "Customer",
                      "Contact",
                      "Total Orders",
                      "Total Spent (GH₵)",
                      "Joined",
                      "Status",
                      "Actions",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className={`px-5 py-4 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted) ${
                          heading === "Actions" ? "text-right" : ""
                        }`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-(--color-border)">
                  {customers.map((customer) => (
                    <tr
                      key={customer.id}
                      className={`transition-colors hover:bg-(--color-surface-muted)/60 ${
                        selectedIds.includes(customer.id)
                          ? "bg-(--color-surface-muted)/40"
                          : ""
                      }`}
                    >
                      <td className="px-5 py-4">
                        <input
                          type="checkbox"
                          aria-label={`Select ${customer.full_name}`}
                          checked={selectedIds.includes(customer.id)}
                          onChange={() =>
                            toggleCustomerSelection(customer.id)
                          }
                          className="h-4 w-4 accent-(--color-accent)"
                        />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex min-w-48 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--color-surface-muted) text-sm font-semibold">
                            {getCustomerInitials(customer.full_name) || (
                              <UserRound size={17} />
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {customer.full_name}
                            </p>

                            <p className="mt-1 text-sm text-(--color-text)">
                              Customer #{customer.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="min-w-48">
                          <p className="break-all text-xs text-(--color-text-muted)">
                            {customer.email || "No email"}
                          </p>

                          <p className="mt-1 text-xs text-(--color-text-muted)">
                            {customer.phone || "No phone number"}
                          </p>

                          <div className="mt-1">
                            <VerificationStatus
                              verified={customer.email_verified}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="text-sm text-(--color-text-muted) tabular-nums">
                          {customer.total_orders}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-(--color-text-muted) tabular-nums">
                        {formatAmount(customer.total_spent)}
                      </td>

                      <td className="px-5 py-4 text-sm text-(--color-text-muted)">
                        {formatDate(customer.created_at)}
                      </td>

                      <td className="px-5 py-4">
                        <CustomerStatus active={customer.is_active} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {renderCustomerActions(customer)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile customer cards */}
            <div className="divide-y divide-(--color-border) md:hidden">
              <div className="flex items-center gap-3 bg-(--color-surface-muted) px-4 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all visible customers"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 accent-(--color-accent)"
                />

                <span className="text-xs font-medium text-(--color-text-muted)">
                  Select all customers on this page
                </span>
              </div>

              {customers.map((customer) => (
                <article
                  key={customer.id}
                  className="space-y-4 p-4"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${customer.full_name}`}
                      checked={selectedIds.includes(customer.id)}
                      onChange={() =>
                        toggleCustomerSelection(customer.id)
                      }
                      className="mt-3 h-4 w-4 accent-(--color-accent)"
                    />

                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-(--color-surface-muted) text-sm font-semibold">
                      {getCustomerInitials(customer.full_name) || (
                        <UserRound size={18} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold">
                        {customer.full_name}
                      </h3>

                      <p className="mt-1 text-sm text-(--color-text)">
                        Customer #{customer.id}
                    </p>

                      <p className="mt-1 break-all text-xs text-(--color-text-muted)">
                        {customer.email || customer.phone || "No contact details"}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <CustomerStatus active={customer.is_active} />

                        <VerificationStatus
                          verified={customer.email_verified}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-(--radius-md) bg-(--color-surface-muted) p-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                        Total Orders
                      </p>

                      <p className="mt-1 text-sm text-(--color-text-muted) tabular-nums">
                        {customer.total_orders}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                        Total spent (GH₵)
                      </p>

                      <p className="mt-1 truncate text-sm text-(--color-text-muted) tabular-nums">
                        {formatAmount(customer.total_spent)}
                      </p>
                    </div>
                  </div>

                  {renderCustomerActions(customer, true)}
                </article>
              ))}
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-4 border-t border-(--color-border) px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-(--color-text-muted)">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, pagination?.count ?? 0)}
                {" of "}
                {pagination?.count ?? 0} customers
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

      {/* Customer details overlay */}
      {(selectedCustomer ||
        customerDetailLoading ||
        customerDetailError) && (
        <CustomerDetailsModal
          customer={selectedCustomer}
          loading={customerDetailLoading}
          error={customerDetailError}
          onClose={handleCloseDetails}
        />
      )}
    </PageContainer>
  );
}