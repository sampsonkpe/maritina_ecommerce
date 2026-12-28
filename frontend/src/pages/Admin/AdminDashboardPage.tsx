// frontend/src/pages/Admin/AdminDashboardPage.tsx

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { orderService } from "../../services/orderService";
import { productService } from "../../services/productService";

import type { Order } from "../../types/order";
import type { Product } from "../../types/product";

import {
  ORDER_STATUS,
  PAYMENT_STATUS,
} from "../../constants/order";

import { formatCurrency } from "../../utils/currency";
import { formatStatus } from "../../utils/status";

import PageHeader from "../../components/common/PageHeader";
import PageContainer from "../../components/common/PageContainer";
import LoadingState from "../../components/common/LoadingState";
import Alert from "../../components/common/Alert";
import StatusBadge from "../../components/common/StatusBadge";

interface MetricCardProps {
  title: string;
  value: string | number;
  description: string;
}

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
        p-4
        sm:p-6
      "
    >
      <p className="text-sm font-medium text-(--color-text-muted)">
        {title}
      </p>

      <p className="mt-4 break-words text-3xl font-bold tracking-tight sm:text-4xl">
        {value}
      </p>

      <p className="mt-3 text-xs leading-5 text-(--color-text-muted) sm:text-sm">
        {description}
      </p>
    </article>
  );
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

function DashboardLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="
        group inline-flex items-center gap-2
        text-sm font-medium
        transition-opacity hover:opacity-70
      "
    >
      {children}

      <ArrowRight
        size={18}
        aria-hidden="true"
        className="
          transition-transform duration-300
          group-hover:translate-x-1
        "
      />
    </Link>
  );
}

export default function AdminDashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [ordersLoading, setOrdersLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);

  const [ordersError, setOrdersError] = useState("");
  const [productsError, setProductsError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadOrders = async () => {
      setOrdersLoading(true);
      setOrdersError("");

      try {
        const data = await orderService.getAdminOrders();

        if (!cancelled) {
          setOrders(data);
        }
      } catch (error) {
        console.error("Failed to load dashboard orders:", error);

        if (!cancelled) {
          setOrdersError("Unable to load order statistics.");
        }
      } finally {
        if (!cancelled) {
          setOrdersLoading(false);
        }
      }
    };

    const loadProducts = async () => {
      setProductsLoading(true);
      setProductsError("");

      try {
        const response = await productService.getProducts();

        const data: Product[] = Array.isArray(response)
          ? response
          : response?.results ?? [];

        if (!cancelled) {
          setProducts(data);
        }
      } catch (error) {
        console.error("Failed to load dashboard products:", error);

        if (!cancelled) {
          setProductsError("Unable to load product statistics.");
        }
      } finally {
        if (!cancelled) {
          setProductsLoading(false);
        }
      }
    };

    loadOrders();
    loadProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  const orderStats = useMemo(() => {
    const total = orders.length;

    const active = orders.filter((order) =>
      [
        ORDER_STATUS.CONFIRMED,
        ORDER_STATUS.PREPARING,
        ORDER_STATUS.OUT_FOR_DELIVERY,
        ORDER_STATUS.READY_FOR_PICKUP,
      ].includes(order.status as never)
    ).length;

    const completed = orders.filter(
      (order) =>
        order.status === ORDER_STATUS.DELIVERED ||
        order.status === ORDER_STATUS.PICKED_UP
    ).length;

    const cancelled = orders.filter(
      (order) => order.status === ORDER_STATUS.CANCELLED
    ).length;

    const paidOrders = orders.filter(
      (order) => order.payment_status === PAYMENT_STATUS.PAID
    );

    const revenue = paidOrders.reduce((totalAmount, order) => {
      const refunded = Number(order.refunded_amount) || 0;
      const orderAmount = Number(order.total_amount) || 0;

      return totalAmount + Math.max(0, orderAmount - refunded);
    }, 0);

    const pendingPayments = orders.filter(
      (order) => order.payment_status === PAYMENT_STATUS.PENDING
    ).length;

    const failedPayments = orders.filter(
      (order) => order.payment_status === PAYMENT_STATUS.FAILED
    ).length;

    const refundedOrders = orders.filter(
      (order) => order.payment_status === PAYMENT_STATUS.REFUNDED
    ).length;

    const deliveryOrders = orders.filter(
      (order) => order.delivery_type === "DELIVERY"
    ).length;

    const pickupOrders = orders.filter(
      (order) => order.delivery_type === "PICKUP"
    ).length;

    return {
      total,
      active,
      completed,
      cancelled,
      revenue,
      pendingPayments,
      failedPayments,
      refundedOrders,
      deliveryOrders,
      pickupOrders,
    };
  }, [orders]);

  const productStats = useMemo(() => {
    const variants = products.flatMap(
      (product) => product.variants ?? []
    );

    return {
      total: products.length,
      totalVariants: variants.length,
      outOfStock: variants.filter(
        (variant) => variant.stock <= 0
      ).length,
      unavailable: variants.filter(
        (variant) => !variant.is_available
      ).length,
    };
  }, [products]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
        )
        .slice(0, 5),
    [orders]
  );

  // Individual order status breakdown.
  // PENDING is excluded because it is not an order status in this system.
  const statusBreakdown = useMemo(
    () =>
      Object.values(ORDER_STATUS)
        .filter((status) => status !== ORDER_STATUS.PENDING)
        .map((status) => ({
          status,
          label: formatStatus(status),
          count: orders.filter(
            (order) => order.status === status
          ).length,
        })),
    [orders]
  );

  // Doughnut chart background.
  const statusChartBackground = (() => {
    if (orderStats.total === 0) {
      return "var(--color-surface-muted)";
    }

    let currentPercentage = 0;

    const segments = statusBreakdown.map((item) => {
      const start = currentPercentage;

      currentPercentage +=
        (item.count / orderStats.total) * 100;

      return `${getChartColour(item.status)} ${start}% ${currentPercentage}%`;
    });

    return `conic-gradient(${segments.join(", ")})`;
  })();

  const showLoading = ordersLoading && productsLoading;

  if (showLoading) {
    return (
      <LoadingState
        message="Loading dashboard..."
        fullPage
      />
    );
  }

  return (
    <PageContainer className="space-y-8">
      <div>
        <PageHeader
          title="Dashboard"
          className="mb-0"
        />

        <p className="mt-2 text-sm text-(--color-text-muted)">
          An overview of the store's performance and activity.
        </p>
      </div>

      {ordersError && (
        <div className="mb-5">
          <Alert message={ordersError} />
        </div>
      )}

      {productsError && (
        <div className="mb-5">
          <Alert message={productsError} />
        </div>
      )}

      {/* Overview */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
          Overview
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <MetricCard
            title="Total Orders"
            value={ordersLoading ? "—" : orderStats.total}
            description="Orders placed through the store"
          />

          <MetricCard
            title="Total Revenue"
            value={
              ordersLoading
                ? "—"
                : formatCurrency(orderStats.revenue)
            }
            description="Paid orders, after recorded refunds"
          />

          <MetricCard
            title="Total Products"
            value={productsLoading ? "—" : productStats.total}
            description="Products in your catalogue"
          />

          <MetricCard
            title="Active Orders"
            value={ordersLoading ? "—" : orderStats.active}
            description="Orders currently in progress"
          />
        </div>
      </section>

      {/* Order Overview */}
      <section className="mt-10">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
          Order Overview
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-2">
          <MetricCard
            title="Completed Orders"
            value={ordersLoading ? "—" : orderStats.completed}
            description="Delivered or Picked up"
          />

          <MetricCard
            title="Cancelled Orders"
            value={ordersLoading ? "—" : orderStats.cancelled}
            description="Orders cancelled"
          />
        </div>
      </section>

      {/* Inventory and Payments */}
      <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <article
          className="
            rounded-2xl border border-(--color-border)
            bg-(--color-surface) p-5 sm:p-6
          "
        >
          <h2 className="text-lg font-semibold">
            Inventory Overview
          </h2>

          {productsLoading ? (
            <p className="mt-6 text-sm text-(--color-text-muted)">
              Loading inventory...
            </p>
          ) : (
            <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-7">
              <div>
                <p className="text-3xl font-bold">
                  {productStats.totalVariants}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Total variants
                </p>
              </div>

              <div>
                <p className="text-3xl font-bold">
                  {productStats.outOfStock}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Out-of-stock variants
                </p>
              </div>

              <div>
                <p className="text-3xl font-bold">
                  {productStats.unavailable}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Unavailable variants
                </p>
              </div>
            </div>
          )}

          <div className="mt-7">
            <DashboardLink to="/admin/catalogue">
              Manage products
            </DashboardLink>
          </div>
        </article>

        <article
          className="
            rounded-2xl border border-(--color-border)
            bg-(--color-surface) p-5 sm:p-6
          "
        >
          <h2 className="text-lg font-semibold">
            Payment Overview
          </h2>

          {ordersLoading ? (
            <p className="mt-6 text-sm text-(--color-text-muted)">
              Loading payment information...
            </p>
          ) : (
            <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-7">
              <div>
                <p className="text-3xl font-bold">
                  {orderStats.pendingPayments}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Pending payments
                </p>
              </div>

              <div>
                <p className="text-3xl font-bold">
                  {orderStats.failedPayments}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Failed payments
                </p>
              </div>

              <div>
                <p className="text-3xl font-bold">
                  {orderStats.refundedOrders}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Refunded orders
                </p>
              </div>
            </div>
          )}

          <div className="mt-7">
            <DashboardLink to="/admin/payments">
              View payments
            </DashboardLink>
          </div>
        </article>
      </section>

      {/* Order Status */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
            Order Status
          </h2>

          <DashboardLink to="/admin/orders">
            All orders
          </DashboardLink>
        </div>

        <div
          className="
            grid grid-cols-1 gap-7
            rounded-2xl border border-(--color-border)
            bg-(--color-surface)
            p-5 sm:p-6
            md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]
            md:items-center
          "
        >
          {/* Doughnut Chart */}
          <div className="flex items-center justify-center">
            <div
              className="
                relative flex size-48 items-center justify-center
                rounded-full sm:size-56
              "
              style={{
                background: statusChartBackground,
              }}
              role="img"
              aria-label={`Order status breakdown: ${statusBreakdown
                .map((item) => `${item.count} ${item.label}`)
                .join(", ")}.`}
            >
              <div
                className="
                  absolute inset-[18%]
                  flex flex-col items-center justify-center
                  rounded-full bg-(--color-surface)
                "
              >
                <span className="text-3xl font-bold tracking-tight">
                  {ordersLoading ? "—" : orderStats.total}
                </span>

                <span className="mt-1 text-xs text-(--color-text-muted)">
                  Total orders
                </span>
              </div>
            </div>
          </div>

          {/* Chart Legend */}
          <div className="space-y-3">
            {statusBreakdown.map((item) => {
              const percentage =
                orderStats.total > 0
                  ? (item.count / orderStats.total) * 100
                  : 0;

              return (
                <div
                  key={item.status}
                  className="
                    grid grid-cols-[minmax(0,1fr)_3.5rem_5.5rem]
                    items-center gap-3
                  "
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: getChartColour(item.status),
                      }}
                    />

                    <span className="truncate text-sm font-medium">
                      {item.label}
                    </span>
                  </div>

                  <span className="text-center text-sm text-(--color-text-muted) tabular-nums">
                    {ordersLoading ? "—" : item.count}
                  </span>

                  <span className="text-right text-sm font-medium tabular-nums">
                    {ordersLoading
                      ? "—"
                      : `${percentage.toFixed(1)}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Fulfilment */}
      <section className="mt-10">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
          Fulfilment
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <article className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-5 sm:p-6">
            <p className="text-sm text-(--color-text-muted)">
              Delivery orders
            </p>

            <p className="mt-3 text-3xl font-bold">
              {ordersLoading ? "—" : orderStats.deliveryOrders}
            </p>
          </article>

          <article className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-5 sm:p-6">
            <p className="text-sm text-(--color-text-muted)">
              Pickup orders
            </p>

            <p className="mt-3 text-3xl font-bold">
              {ordersLoading ? "—" : orderStats.pickupOrders}
            </p>
          </article>
        </div>
      </section>

      {/* Recent Orders */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
            Recent Orders
          </h2>

          <DashboardLink to="/admin/orders">
            View all
          </DashboardLink>
        </div>

        <div className="overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-surface)">
          {ordersLoading ? (
            <p className="p-6 text-sm text-(--color-text-muted)">
              Loading recent orders...
            </p>
          ) : recentOrders.length === 0 ? (
            <p className="p-6 text-sm text-(--color-text-muted)">
              No orders available.
            </p>
          ) : (
            <div className="divide-y divide-(--color-border)">
              {recentOrders.map((order) => {
                const customer =
                  order.guest_full_name ||
                  order.user_email ||
                  order.guest_email ||
                  "Customer";

                return (
                  <Link
                    key={order.id}
                    to={`/admin/orders?order=${order.id}`}
                    className="
                      flex flex-col gap-3
                      px-5 py-4
                      transition-colors
                      hover:bg-(--color-surface-muted)
                      sm:grid
                      sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]
                      sm:items-center
                      sm:gap-6
                    "
                  >
                    {/* Order information */}
                    <div className="min-w-0">
                      <p className="font-semibold">
                        Order #{order.id}
                      </p>

                      <p className="mt-1 truncate text-sm text-(--color-text-muted)">
                        {customer}
                      </p>

                      <p className="mt-1 text-xs text-(--color-text-muted)">
                        {formatDate(order.created_at)}
                      </p>
                    </div>

                    {/* Status and total */}
                    <div
                      className="
                        flex w-full items-center justify-between gap-3
                        sm:contents
                      "
                    >
                      <div className="flex items-center sm:justify-center">
                        <StatusBadge status={order.status} />
                      </div>

                      <span className="shrink-0 text-sm font-semibold">
                        {formatCurrency(order.total_amount)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </PageContainer>
  );
}

// Chart colours corresponding to the existing status badge palette.
function getChartColour(status: string): string {
  switch (status) {
    case ORDER_STATUS.CONFIRMED:
      return "#06b6d4";

    case ORDER_STATUS.PREPARING:
      return "#3b82f6";

    case ORDER_STATUS.OUT_FOR_DELIVERY:
      return "#a855f7";

    case ORDER_STATUS.READY_FOR_PICKUP:
      return "#8b5cf6";

    case ORDER_STATUS.DELIVERED:
      return "#22c55e";

    case ORDER_STATUS.PICKED_UP:
      return "#10b981";

    case ORDER_STATUS.CANCELLED:
      return "#ef4444";

    default:
      return "#9ca3af";
  }
}