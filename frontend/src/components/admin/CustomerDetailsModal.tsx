// frontend/src/components/admin/CustomerDetailsModal.tsx

import { useEffect } from "react";
import { X } from "lucide-react";

import type {
  CustomerDetail,
  CustomerOrder,
  CustomerPayment,
} from "../../types/customer";

import Button from "../common/Button";
import StatusBadge from "../common/StatusBadge";

type CustomerStatusAction = "activate" | "deactivate";

interface CustomerDetailsModalProps {
  customer: CustomerDetail | null;
  loading?: boolean;
  error?: string;
  actionLoading?: boolean;
  onClose: () => void;
  onEdit: (customer: CustomerDetail) => void;
  onStatusChange: (
    customer: CustomerDetail,
    action: CustomerStatusAction
  ) => void;
}

/* ================= HELPERS ================= */

function formatCurrency(value: string | number | null | undefined) {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatAmount(value: string | number | null | undefined) {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(value: string) {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function StatusLabel({ value }: { value: string }) {
  const normalised = value.toLowerCase();

  const positive = [
    "success",
    "paid",
    "delivered",
    "picked_up",
    "refunded",
    "completed",
    "active",
    "resolved",
  ].includes(normalised);

  const negative = [
    "failed",
    "cancelled",
    "canceled",
    "refund_failed",
    "inactive",
  ].includes(normalised);

  const styles = positive
    ? "bg-(--color-success)/10 text-(--color-success)"
    : negative
      ? "bg-(--color-danger)/10 text-(--color-danger)"
      : "bg-(--color-warning)/10 text-(--color-warning)";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}
    >
      {formatStatus(value)}
    </span>
  );
}

function SectionHeading({
  title,
  count,
}: {
  title: string;
  count?: number;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h3 className="font-semibold">{title}</h3>

      {count !== undefined && (
        <span className="text-xs text-(--color-text-muted)">
          {count.toLocaleString("en-GB")}
        </span>
      )}
    </div>
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-(--color-text-muted)">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-medium">
        {value || "—"}
      </p>
    </div>
  );
}

/* ================= ORDER HISTORY ================= */

function OrderHistoryRow({ order }: { order: CustomerOrder }) {
  const itemCount = order.items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  return (
    <tr className="border-b border-(--color-border) last:border-0">
      <td className="px-4 py-4">
        <p className="text-sm font-semibold">
          #{order.id}
        </p>

        <p className="mt-1 text-xs text-(--color-text-muted)">
          {formatDate(order.created_at)}
        </p>

        <p className="mt-1 text-xs text-(--color-text-muted)">
          {order.delivery_type_display || order.delivery_type}
        </p>
      </td>

      <td className="px-4 py-4">
        <div className="min-w-40 space-y-1">
          {order.items.map((item) => (
            <div key={item.id} className="text-sm">
              <p className="font-medium">
                {item.product_name}
              </p>

              <p className="text-xs text-(--color-text-muted)">
                {item.variant_name
                  ? `${item.variant_name} · `
                  : ""}
                Qty: {item.quantity}
              </p>
            </div>
          ))}

          {order.items.length === 0 && (
            <span className="text-xs text-(--color-text-muted)">
              No item details
            </span>
          )}

          <p className="pt-1 text-xs text-(--color-text-muted)">
            {itemCount} item(s)
          </p>
        </div>
      </td>

      <td className="px-4 py-4">
        <StatusBadge status={order.status} />
      </td>

      <td className="px-4 py-4">
        <p className="text-sm font-semibold tabular-nums">
          {formatAmount(order.total_amount)}
        </p>

        {Number(order.refunded_amount ?? 0) > 0 && (
          <p className="mt-1 text-xs text-(--color-text-muted)">
            Refunded: {formatAmount(order.refunded_amount)}
          </p>
        )}
      </td>
    </tr>
  );
}

/* ================= PAYMENT HISTORY ================= */

function PaymentHistoryRow({
  payment,
}: {
  payment: CustomerPayment;
}) {
  const refundedAmount = Number(payment.refunded_amount ?? 0);

  return (
    <tr className="border-b border-(--color-border) last:border-0">
      <td className="px-4 py-4">
        <p className="max-w-56 break-all text-sm font-semibold">
          {payment.reference}
        </p>

        <p className="mt-1 text-xs text-(--color-text-muted)">
          {formatDate(payment.created_at)}
        </p>
      </td>

      <td className="px-4 py-4">
        <p className="text-sm">
          {payment.order_id ? `#${payment.order_id}` : "—"}
        </p>
      </td>

      <td className="px-4 py-4">
        <p className="text-sm">
          {payment.payment_method || "—"}
        </p>

        <p className="mt-1 text-xs text-(--color-text-muted)">
          {payment.provider || "—"}
        </p>
      </td>

      <td className="px-4 py-4">
        <StatusLabel value={payment.status} />

        {refundedAmount > 0 && (
          <p className="mt-2 text-xs text-(--color-text-muted)">
            Refunded: {formatCurrency(refundedAmount)}
          </p>
        )}
      </td>

      <td className="px-4 py-4">
        <p className="whitespace-nowrap text-sm font-semibold tabular-nums">
          {formatCurrency(payment.amount)}
        </p>
      </td>
    </tr>
  );
}

/* ================= CUSTOMER DETAILS MODAL ================= */

export default function CustomerDetailsModal({
  customer,
  loading = false,
  error = "",
  actionLoading = false,
  onClose,
  onEdit,
  onStatusChange,
}: CustomerDetailsModalProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="
        fixed inset-0 z-50 flex items-end justify-center
        bg-black/60 p-0 backdrop-blur-sm
        sm:items-center sm:p-5
      "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-details-title"
        className="
          flex max-h-[94vh] w-full max-w-5xl flex-col
          overflow-hidden rounded-t-2xl
          border border-(--color-border)
          bg-(--color-surface) shadow-2xl
          sm:max-h-[90vh] sm:rounded-2xl
        "
      >
        {/* HEADER */}

        <header className="flex items-start justify-between gap-4 border-b border-(--color-border) px-5 py-5 sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-(--color-text-muted)">
              Customer profile
            </p>

            <h2
              id="customer-details-title"
              className="mt-1 truncate text-xl font-semibold sm:text-2xl"
            >
              {customer?.full_name ?? "Customer details"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close customer details"
            className="
              rounded-lg p-2 text-(--color-text-muted)
              transition-colors hover:bg-(--color-background)
              hover:text-(--color-text)
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-(--color-accent)
            "
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {/* CONTENT */}

        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto p-5 sm:p-7">
          {loading && (
            <div className="py-16 text-center">
              <div
                className="
                  mx-auto h-8 w-8 animate-spin rounded-full
                  border-2 border-(--color-border)
                  border-t-(--color-accent)
                "
              />

              <p className="mt-4 text-sm text-(--color-text-muted)">
                Loading customer details...
              </p>
            </div>
          )}

          {!loading && error && (
            <div
              role="alert"
              className="
                rounded-xl border border-(--color-danger)/30
                bg-(--color-danger)/5 p-4
                text-sm text-(--color-danger)
              "
            >
              {error}
            </div>
          )}

          {!loading && !error && customer && (
            <>
              {/* ACCOUNT OVERVIEW */}

              <section>
                <SectionHeading title="ACCOUNT OVERVIEW" />

                <div className="rounded-xl border border-(--color-border) p-4">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <DetailItem
                      label="Email address"
                      value={customer.email || "No email address"}
                    />

                    <DetailItem
                      label="Phone number"
                      value={customer.phone || "No phone number"}
                    />

                    <DetailItem
                      label="Username"
                      value={customer.username || "Not set"}
                    />

                    <div>
                      <p className="text-xs text-(--color-text-muted)">
                        Account status
                      </p>

                      <div className="mt-1">
                        <StatusLabel
                          value={customer.is_active ? "Active" : "Inactive"}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* CUSTOMER ACTIVITY */}

              <section>
                <SectionHeading title="CUSTOMER ACTIVITY" />

                <div className="rounded-xl border border-(--color-border) p-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DetailItem
                      label="Account created"
                      value={formatDate(customer.created_at)}
                    />

                    <DetailItem
                      label="Last account update"
                      value={formatDate(customer.updated_at)}
                    />

                    <DetailItem
                      label="Email Verification"
                      value={
                        customer.email_verified
                          ? `Verified ${
                              customer.email_verified_at
                                ? `· ${formatDate(customer.email_verified_at)}`
                                : ""
                            }`
                          : "Not verified"
                      }
                    />

                    <DetailItem
                      label="Customer Reference ID"
                      value={`#${customer.id}`}
                    />
                  </div>
                </div>
              </section>

              {/* ORDER HISTORY */}

              <section>
                <SectionHeading
                  title="ORDER HISTORY"
                  count={customer.orders.length}
                />

                {customer.orders.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-(--color-border) p-6 text-center text-sm text-(--color-text-muted)">
                    This customer has no orders yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-(--color-border)">
                    <table className="w-full min-w-[680px] text-left">
                      <thead className="bg-(--color-surface-muted)">
                        <tr>
                          {[
                            "Order",
                            "Items",
                            "Status",
                            "Total (GH₵)",
                          ].map((heading) => (
                            <th
                              key={heading}
                              className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
                            >
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {customer.orders.map((order) => (
                          <OrderHistoryRow
                            key={order.id}
                            order={order}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* PAYMENT HISTORY */}

              <section>
                <SectionHeading
                  title="PAYMENT HISTORY"
                  count={customer.payments.length}
                />

                {customer.payments.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-(--color-border) p-6 text-center text-sm text-(--color-text-muted)">
                    No payment records are available.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-(--color-border)">
                    <table className="w-full min-w-[680px] text-left">
                      <thead className="bg-(--color-surface-muted)">
                        <tr>
                          {[
                            "Reference / Date",
                            "Order",
                            "Method / Provider",
                            "Status",
                            "Amount",
                          ].map((heading) => (
                            <th
                              key={heading}
                              className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)"
                            >
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {customer.payments.map((payment) => (
                          <PaymentHistoryRow
                            key={payment.id}
                            payment={payment}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* FOOTER ACTIONS */}

        <footer className="flex flex-col gap-2 border-t border-(--color-border) px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
          {customer && (
            <>
              <Button
                variant="secondary"
                onClick={() => onEdit(customer)}
                disabled={loading || actionLoading}
                className="w-full sm:w-auto"
              >
                Edit customer
              </Button>

              <Button
                variant={customer.is_active ? "danger" : "success"}
                onClick={() =>
                  onStatusChange(
                    customer,
                    customer.is_active ? "deactivate" : "activate"
                  )
                }
                disabled={loading || actionLoading}
                className="w-full sm:w-auto"
              >
                {actionLoading
                  ? "Please wait..."
                  : customer.is_active
                    ? "Deactivate account"
                    : "Activate account"}
              </Button>
            </>
          )}
        </footer>
      </section>
    </div>
  );
}