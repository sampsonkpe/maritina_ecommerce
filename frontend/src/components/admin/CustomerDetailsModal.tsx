import { useEffect } from "react";
import {
  X,
  UserRound,
  ShoppingBag,
  CreditCard,
  Mail,
  Phone,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";

import type {
  CustomerDetail,
  CustomerOrder,
  CustomerPayment,
} from "../../types/customer";

interface CustomerDetailsModalProps {
  customer: CustomerDetail | null;
  loading?: boolean;
  error?: string;
  onClose: () => void;
}

function formatCurrency(value: string | number | null | undefined) {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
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

function StatusLabel({ value }: { value: string }) {
  const normalised = value.toLowerCase();

  const positive = [
    "success",
    "paid",
    "delivered",
    "picked_up",
    "refunded",
    "completed",
  ].includes(normalised);

  const negative = [
    "failed",
    "cancelled",
    "canceled",
    "refund_failed",
  ].includes(normalised);

  const styles = positive
    ? "bg-(--color-success)/10 text-(--color-success)"
    : negative
      ? "bg-(--color-danger)/10 text-(--color-danger)"
      : "bg-(--color-warning)/10 text-(--color-warning)";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}
    >
      {value.replaceAll("_", " ")}
    </span>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  count,
}: {
  icon: typeof UserRound;
  title: string;
  count?: number;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Icon
          size={18}
          className="text-(--color-text-muted)"
          aria-hidden="true"
        />

        <h3 className="font-semibold">{title}</h3>
      </div>

      {count !== undefined && (
        <span className="text-xs text-(--color-text-muted)">
          {count.toLocaleString("en-GB")}
        </span>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description: string;
}) {
  return (
    <article className="rounded-xl border border-(--color-border) bg-(--color-background) p-4">
      <p className="text-xs text-(--color-text-muted)">{label}</p>

      <p className="mt-2 break-words text-xl font-semibold">
        {value}
      </p>

      <p className="mt-1 text-xs text-(--color-text-muted)">
        {description}
      </p>
    </article>
  );
}

function OrderHistoryItem({ order }: { order: CustomerOrder }) {
  return (
    <article className="rounded-xl border border-(--color-border) p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">Order #{order.id}</p>

          <p className="mt-1 text-xs text-(--color-text-muted)">
            {formatDate(order.created_at)}
          </p>
        </div>

        <StatusLabel value={order.status} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div>
          <p className="text-xs text-(--color-text-muted)">Order total</p>
          <p className="mt-1 text-sm font-medium">
            {formatCurrency(order.total_amount)}
          </p>
        </div>

        <div>
          <p className="text-xs text-(--color-text-muted)">Payment</p>
          <div className="mt-1">
            <StatusLabel value={order.payment_status} />
          </div>
        </div>

        <div>
          <p className="text-xs text-(--color-text-muted)">Items</p>
          <p className="mt-1 text-sm font-medium">
            {order.items.reduce(
              (total, item) => total + item.quantity,
              0
            )}
          </p>
        </div>
      </div>

      {order.items.length > 0 && (
        <div className="mt-4 border-t border-(--color-border) pt-3">
          <p className="mb-2 text-xs font-medium text-(--color-text-muted)">
            Order items
          </p>

          <div className="space-y-2">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium">{item.product_name}</p>

                  {item.variant_name && (
                    <p className="text-xs text-(--color-text-muted)">
                      {item.variant_name}
                    </p>
                  )}

                  <p className="text-xs text-(--color-text-muted)">
                    Qty: {item.quantity}
                  </p>
                </div>

                <p className="shrink-0">
                  {formatCurrency(item.subtotal)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

function PaymentHistoryItem({
  payment,
}: {
  payment: CustomerPayment;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-(--color-border) p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="break-all text-sm font-semibold">
          {payment.reference}
        </p>

        <p className="mt-1 text-xs text-(--color-text-muted)">
          {formatDate(payment.created_at)}
          {payment.order_id ? ` · Order #${payment.order_id}` : ""}
        </p>

        {payment.payment_method && (
          <p className="mt-1 text-xs text-(--color-text-muted)">
            {payment.payment_method}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
        <p className="font-semibold">
          {formatCurrency(payment.amount)}
        </p>

        <StatusLabel value={payment.status} />
      </div>
    </article>
  );
}

export default function CustomerDetailsModal({
  customer,
  loading = false,
  error = "",
  onClose,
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
          flex max-h-[94vh] w-full max-w-4xl flex-col
          overflow-hidden rounded-t-2xl
          border border-(--color-border)
          bg-(--color-surface) shadow-2xl
          sm:max-h-[90vh] sm:rounded-2xl
        "
      >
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

            {customer && (
              <p className="mt-1 text-sm text-(--color-text-muted)">
                Customer #{customer.id}
              </p>
            )}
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
              <section>
                <SectionHeading
                  icon={UserRound}
                  title="Account overview"
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-(--color-border) p-4">
                    <div className="flex items-center gap-2 text-sm text-(--color-text-muted)">
                      <Mail size={16} aria-hidden="true" />
                      Email address
                    </div>

                    <p className="mt-2 break-all text-sm font-medium">
                      {customer.email || "Not provided"}
                    </p>

                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <ShieldCheck
                        size={14}
                        aria-hidden="true"
                        className={
                          customer.email_verified
                            ? "text-(--color-success)"
                            : "text-(--color-text-muted)"
                        }
                      />

                      {customer.email_verified
                        ? "Email verified"
                        : "Email not verified"}
                    </div>
                  </div>

                  <div className="rounded-xl border border-(--color-border) p-4">
                    <div className="flex items-center gap-2 text-sm text-(--color-text-muted)">
                      <Phone size={16} aria-hidden="true" />
                      Phone number
                    </div>

                    <p className="mt-2 text-sm font-medium">
                      {customer.phone || "Not provided"}
                    </p>

                    <div className="mt-2 flex items-center gap-2 text-xs text-(--color-text-muted)">
                      <CalendarDays size={14} aria-hidden="true" />
                      Joined {formatDate(customer.created_at)}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-(--color-text-muted)">
                    Account status:
                  </span>

                  <StatusLabel
                    value={customer.is_active ? "Active" : "Inactive"}
                  />
                </div>
              </section>

              <section>
                <SectionHeading
                  icon={ShoppingBag}
                  title="Purchase summary"
                />

                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                  <SummaryCard
                    label="Total orders"
                    value={customer.total_orders.toLocaleString("en-GB")}
                    description="All registered orders"
                  />

                  <SummaryCard
                    label="Total spent"
                    value={formatCurrency(customer.total_spent)}
                    description="Net successful payments"
                  />

                  <SummaryCard
                    label="Completed"
                    value={customer.completed_orders.toLocaleString("en-GB")}
                    description="Delivered or picked up"
                  />

                  <SummaryCard
                    label="Cancelled"
                    value={customer.cancelled_orders.toLocaleString("en-GB")}
                    description="Cancelled orders"
                  />
                </div>
              </section>

              <section>
                <SectionHeading
                  icon={ShoppingBag}
                  title="Order history"
                  count={customer.orders.length}
                />

                {customer.orders.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-(--color-border) p-6 text-center text-sm text-(--color-text-muted)">
                    This customer has no orders yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {customer.orders.map((order) => (
                      <OrderHistoryItem
                        key={order.id}
                        order={order}
                      />
                    ))}
                  </div>
                )}
              </section>

              <section>
                <SectionHeading
                  icon={CreditCard}
                  title="Payment history"
                  count={customer.payments.length}
                />

                {customer.payments.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-(--color-border) p-6 text-center text-sm text-(--color-text-muted)">
                    No payment records are available.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {customer.payments.map((payment) => (
                      <PaymentHistoryItem
                        key={payment.id}
                        payment={payment}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        <footer className="flex justify-end border-t border-(--color-border) px-5 py-4 sm:px-7">
          <button
            type="button"
            onClick={onClose}
            className="
              min-h-10 rounded-xl border border-(--color-border)
              px-5 py-2 text-sm font-medium
              transition-colors hover:bg-(--color-background)
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-(--color-accent)
            "
          >
            Close
          </button>
        </footer>
      </section>
    </div>
  );
}