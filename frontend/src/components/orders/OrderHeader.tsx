import type { Order } from "../../types/order";

import StatusBadge from "../common/StatusBadge";
import { formatCurrency } from "../../utils/currency";

import {
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface OrderHeaderProps {
  order: Order;
  showCustomer?: boolean;
  onToggle: () => void;
  expanded: boolean;
}

export default function OrderHeader({
  order,
  expanded,
  onToggle,
  showCustomer = false,
}: OrderHeaderProps) {
  return (
    <>
      {/* Mobile Layout */}
      <div className="grid grid-cols-1 gap-4 sm:hidden">
        {/* Order number and status */}
        <div className="flex min-w-0 items-center justify-between gap-3">
          <h2 className="min-w-0 whitespace-nowrap text-xl font-semibold">
            Order #{order.id}
          </h2>

          <div className="shrink-0">
            <StatusBadge status={order.status} />
          </div>
        </div>

        {/* Customer */}
        {showCustomer && (
          <p className="min-w-0 truncate text-sm text-(--color-text-muted)">
            {order.user_email}
          </p>
        )}

        {/* Delivery type and total */}
        <div className="flex min-w-0 items-center justify-between gap-3">
          <p className="min-w-0 text-(--color-text)">
            {order.delivery_type_display}
          </p>

          <div className="flex shrink-0 items-center gap-1">
            <p className="whitespace-nowrap text-xl font-bold">
              {formatCurrency(order.total_amount)}
            </p>

            <button
              type="button"
              aria-label={
                expanded ? "Collapse order" : "Expand order"
              }
              aria-expanded={expanded}
              onClick={onToggle}
              className="
                rounded-md
                p-2
                text-(--color-text-muted)
                transition
                hover:bg-(--color-surface-muted)
                hover:text-(--color-text)
              "
            >
              {expanded ? (
                <ChevronUp size={22} />
              ) : (
                <ChevronDown size={22} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Layout — Preserved */}
      <div className="hidden grid-cols-[minmax(0,1fr)_auto] gap-4 sm:grid">
        {/* Left */}
        <div className="min-w-0">
          <h2 className="text-xl font-semibold sm:text-2xl">
            Order #{order.id}
          </h2>

          {showCustomer && (
            <p className="mt-2 text-sm text-(--color-text-muted)">
              {order.user_email}
            </p>
          )}

          <p className="mt-3 text-(--color-text)">
            {order.delivery_type_display}
          </p>
        </div>

        {/* Right */}
        <div className="flex min-w-0 flex-col items-end gap-4">
          <StatusBadge status={order.status} />

          <div className="flex items-center gap-2">
            <p className="text-xl font-bold sm:text-3xl">
              {formatCurrency(order.total_amount)}
            </p>

            <button
              type="button"
              aria-label={
                expanded ? "Collapse order" : "Expand order"
              }
              aria-expanded={expanded}
              onClick={onToggle}
              className="
                rounded-md
                p-2
                text-(--color-text-muted)
                transition
                hover:bg-(--color-surface-muted)
                hover:text-(--color-text)
              "
            >
              {expanded ? (
                <ChevronUp size={22} />
              ) : (
                <ChevronDown size={22} />
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}