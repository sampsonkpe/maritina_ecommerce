import {
  DELIVERY_TYPE,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "../../constants/order";

import Input from "../common/Input";
import Select from "../common/Select";

interface AdminOrderFiltersProps {
  search: string;
  statusFilter: string;
  paymentStatusFilter: string;
  deliveryTypeFilter: string;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onPaymentStatusChange: (value: string) => void;
  onDeliveryTypeChange: (value: string) => void;
  onClear: () => void;
}

export default function AdminOrderFilters({
  search,
  statusFilter,
  paymentStatusFilter,
  deliveryTypeFilter,
  onSearchChange,
  onStatusChange,
  onPaymentStatusChange,
  onDeliveryTypeChange,
  onClear,
}: AdminOrderFiltersProps) {
  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "" ||
    paymentStatusFilter !== "" ||
    deliveryTypeFilter !== "";

  return (
    <section
      className="
        rounded-(--radius-lg)
        border
        border-(--color-border)
        bg-(--color-surface)
        p-5
        sm:p-6
      "
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Input
          label="Search orders"
          name="search"
          type="search"
          placeholder="Search by customer, email, phone or order ID..."
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />

        <Select
          label="Order status"
          name="status"
          value={statusFilter}
          onChange={(event) => onStatusChange(event.target.value)}
        >
          <option value="">All Order Statuses</option>

          {ORDER_STATUS_OPTIONS.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </Select>

        <Select
          label="Payment status"
          name="paymentStatus"
          value={paymentStatusFilter}
          onChange={(event) =>
            onPaymentStatusChange(event.target.value)
          }
        >
          <option value="">All Payment Statuses</option>

          {PAYMENT_STATUS_OPTIONS.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </Select>

        <Select
          label="Delivery types"
          name="deliveryType"
          value={deliveryTypeFilter}
          onChange={(event) =>
            onDeliveryTypeChange(event.target.value)
          }
        >
          <option value="">All Delivery Types</option>
          <option value={DELIVERY_TYPE.DELIVERY}>Delivery</option>
          <option value={DELIVERY_TYPE.PICKUP}>Pickup</option>
        </Select>
      </div>

      {hasFilters && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClear}
            className="
              text-sm
              font-medium
              text-(--color-text-muted)
              underline
              underline-offset-4
              transition-colors
              hover:text-(--color-text)
              focus-visible:outline-2
              focus-visible:outline-offset-4
              focus-visible:outline-(--color-accent)
            "
          >
            Clear Filters
          </button>
        </div>
      )}
    </section>
  );
}