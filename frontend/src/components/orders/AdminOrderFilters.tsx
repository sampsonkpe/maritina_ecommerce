import {
  DELIVERY_TYPE,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "../../constants/order";

import Button from "../common/Button";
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
  return (
    <div className="mb-8 space-y-4">
      {/* Search */}
      <input
        aria-label="Search orders"
        type="text"
        placeholder="Search by customer name, email, phone or order ID..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className="
          w-full
          min-w-0
          rounded-(--radius-md)
          border
          border-(--color-border)
          bg-(--color-surface)
          px-4
          py-3
          text-sm
          text-(--color-text)
          outline-none
          transition-colors
          placeholder:text-(--color-text-muted)
          focus:border-(--color-text)
          focus-visible:ring-2
          focus-visible:ring-(--color-accent)
          focus-visible:ring-offset-2
          focus-visible:ring-offset-(--color-background)
        "
      />

      {/* Filters */}
      <div
        className="
          grid
          grid-cols-1
          gap-3
          sm:grid-cols-2
          lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]
          lg:items-center
        "
      >
        <Select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="">All Order Statuses</option>

          {ORDER_STATUS_OPTIONS.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by payment status"
          value={paymentStatusFilter}
          onChange={(e) =>
            onPaymentStatusChange(e.target.value)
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
          aria-label="Filter by delivery type"
          value={deliveryTypeFilter}
          onChange={(e) =>
            onDeliveryTypeChange(e.target.value)
          }
        >
          <option value="">All Delivery Types</option>

          <option value={DELIVERY_TYPE.DELIVERY}>
            Delivery
          </option>

          <option value={DELIVERY_TYPE.PICKUP}>
            Pickup
          </option>
        </Select>

        <Button
          type="button"
          variant="secondary"
          rounded="full"
          onClick={onClear}
          className="w-full lg:w-auto lg:px-6"
        >
          Clear Filters
        </Button>
      </div>
    </div>
  );
}