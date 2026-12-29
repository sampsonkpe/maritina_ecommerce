import { ORDER_STATUS } from "../constants/order";
import { PAYMENT_STATUS } from "../constants/payment";

/* ================= FORMATTING ================= */

export function formatStatus(status: string) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/* ================= STATUS STYLING ================= */

export function getStatusClasses(status: string) {
  switch (status.trim().toUpperCase()) {
    /* ---------- Orders ---------- */

    case ORDER_STATUS.PENDING:
      return `
        border border-(--color-border)
        bg-(--color-surface-muted)
        text-(--color-text-muted)
      `;

    case ORDER_STATUS.CONFIRMED:
      return `
        border border-cyan-300
        bg-cyan-100
        text-cyan-800
        dark:border-cyan-800
        dark:bg-cyan-950
        dark:text-cyan-300
      `;

    case ORDER_STATUS.PREPARING:
      return `
        border border-blue-300
        bg-blue-100
        text-blue-800
        dark:border-blue-800
        dark:bg-blue-950
        dark:text-blue-300
      `;

    case ORDER_STATUS.OUT_FOR_DELIVERY:
      return `
        border border-purple-300
        bg-purple-100
        text-purple-800
        dark:border-purple-800
        dark:bg-purple-950
        dark:text-purple-300
      `;

    case ORDER_STATUS.READY_FOR_PICKUP:
      return `
        border border-violet-300
        bg-violet-100
        text-violet-800
        dark:border-violet-800
        dark:bg-violet-950
        dark:text-violet-300
      `;

    case ORDER_STATUS.DELIVERED:
      return `
        border border-green-300
        bg-green-100
        text-green-800
        dark:border-green-800
        dark:bg-green-950
        dark:text-green-300
      `;

    case ORDER_STATUS.PICKED_UP:
      return `
        border border-emerald-300
        bg-emerald-100
        text-emerald-800
        dark:border-emerald-800
        dark:bg-emerald-950
        dark:text-emerald-300
      `;

    case ORDER_STATUS.CANCELLED:
      return `
        border border-red-300
        bg-red-100
        text-red-800
        dark:border-red-800
        dark:bg-red-950
        dark:text-red-300
      `;

    case "REFUND_FAILED":
      return `
        border border-amber-300
        bg-amber-100
        text-amber-800
        dark:border-amber-800
        dark:bg-amber-950
        dark:text-amber-300
      `;

    /* ---------- Products and Customers ---------- */

    case "ACTIVE":
    case "IN_STOCK":
      return `
        border border-transparent
        bg-(--color-success)/10
        text-(--color-success)
      `;

    case "INACTIVE":
      return `
        border border-transparent
        bg-(--color-text-muted)/10
        text-(--color-text-muted)
      `;

    case "ARCHIVED":
      return `
        border border-transparent
        bg-(--color-warning)/10
        text-(--color-warning)
      `;

    /* ---------- Inventory ---------- */

    case "LOW_STOCK":
    case "OPEN":
      return `
        border border-transparent
        bg-(--color-warning)/10
        text-(--color-warning)
      `;

    case "OUT_OF_STOCK":
      return `
        border border-transparent
        bg-(--color-error)/10
        text-(--color-error)
      `;

    /* ---------- Inventory Alerts ---------- */

    case "ACKNOWLEDGED":
      return `
        border border-transparent
        bg-(--color-info)/10
        text-(--color-info)
      `;

    case "RESOLVED":
      return `
        border border-transparent
        bg-(--color-success)/10
        text-(--color-success)
      `;

    /* ---------- Default ---------- */

    default:
      return `
        border border-(--color-border)
        bg-(--color-surface-muted)
        text-(--color-text-muted)
      `;
  }
}

/* ================= STATUS DOTS ================= */

export function getStatusDotClasses(status: string) {
  switch (status.trim().toUpperCase()) {
    /* ---------- Success ---------- */

    case "ACTIVE":
    case "IN_STOCK":
    case "RESOLVED":
      return "bg-(--color-success)";

    /* ---------- Warning ---------- */

    case "ARCHIVED":
    case "LOW_STOCK":
    case "OPEN":
      return "bg-(--color-warning)";

    /* ---------- Error ---------- */

    case "OUT_OF_STOCK":
      return "bg-(--color-error)";

    /* ---------- Information ---------- */

    case "ACKNOWLEDGED":
      return "bg-(--color-info)";

    /* ---------- Neutral ---------- */

    case "INACTIVE":
      return "bg-(--color-text-muted)";

    /* ---------- Orders ---------- */

    case ORDER_STATUS.PENDING:
      return "bg-(--color-text-muted)";

    case ORDER_STATUS.CONFIRMED:
      return "bg-cyan-500";

    case ORDER_STATUS.PREPARING:
      return "bg-blue-500";

    case ORDER_STATUS.OUT_FOR_DELIVERY:
      return "bg-purple-500";

    case ORDER_STATUS.READY_FOR_PICKUP:
      return "bg-violet-500";

    case ORDER_STATUS.DELIVERED:
      return "bg-green-500";

    case ORDER_STATUS.PICKED_UP:
      return "bg-emerald-500";

    case ORDER_STATUS.CANCELLED:
      return "bg-red-500";

    case "REFUND_FAILED":
      return "bg-amber-500";

    default:
      return "bg-(--color-text-muted)";
  }
}

/* ================= PAYMENT STATUS ================= */

export function getPaymentStatusClasses(status: string) {
  switch (status) {
    case PAYMENT_STATUS.PENDING:
      return `
        bg-amber-200 text-amber-800
        dark:bg-amber-900 dark:text-amber-300
      `;

    case PAYMENT_STATUS.PAID:
      return `
        bg-teal-200 text-teal-800
        dark:bg-teal-900 dark:text-teal-300
      `;

    case PAYMENT_STATUS.FAILED:
      return `
        bg-red-200 text-red-800
        dark:bg-red-900 dark:text-red-300
      `;

    case PAYMENT_STATUS.REFUNDED:
      return `
        bg-indigo-200 text-indigo-800
        dark:bg-indigo-900 dark:text-indigo-300
      `;

    default:
      return `
        bg-gray-200 text-gray-800
        dark:bg-gray-700 dark:text-gray-100
      `;
  }
}