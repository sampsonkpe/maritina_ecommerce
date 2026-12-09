import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  CreditCard,
  Package,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";

import { orderService } from "../../services/orderService";
import { productService } from "../../services/productService";

import type { Order } from "../../types/order";
import type { Product } from "../../types/product";

import {
  ORDER_STATUS,
  PAYMENT_STATUS,
} from "../../constants/order";

import { formatCurrency } from "../../utils/currency";

import PageHeader from "../../components/common/PageHeader";
import PageContainer from "../../components/common/PageContainer";
import LoadingState from "../../components/common/LoadingState";
import Alert from "../../components/common/Alert";

interface MetricCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
}

function MetricCard({
  title,
  value,
  description,
  icon,
}: MetricCardProps) {
  return (
    <article
      className="
        rounded-2xl
        border
        border-(--color-border)
        bg-(--color-surface)
        p-5
        sm:p-6
      "
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-(--color-text-muted)">
            {title}
          </p>

          <p className="mt-3 text-2xl font-bold tracking-tight">
            {value}
          </p>

          <p className="mt-2 text-xs text-(--color-text-muted)">
            {description}
          </p>
        </div>

        <div
          className="
            rounded-xl
            bg-(--color-surface-muted)
            p-3
            text-(--color-text)
          "
        >
          {icon}
        </div>
      </div>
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

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase()
    );
}

function getStatusClasses(status: string) {
  switch (status) {
    case ORDER_STATUS.DELIVERED:
    case ORDER_STATUS.PICKED_UP:
    case PAYMENT_STATUS.PAID:
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";

    case ORDER_STATUS.CANCELLED:
    case PAYMENT_STATUS.FAILED:
      return "bg-red-500/10 text-red-700 dark:text-red-400";

    case PAYMENT_STATUS.REFUNDED:
      return "bg-purple-500/10 text-purple-700 dark:text-purple-400";

    default:
      return "bg-amber-500/10 text-amber-700 dark:text-amber-400";
  }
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

    const pending = orders.filter(
      (order) => order.status === ORDER_STATUS.PENDING
    ).length;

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
      pending,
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

    const totalVariants = variants.length;

    const outOfStock = variants.filter(
      (variant) => variant.stock <= 0
    ).length;

    const unavailable = variants.filter(
      (variant) => !variant.is_available
    ).length;

    return {
      total: products.length,
      totalVariants,
      outOfStock,
      unavailable,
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

  const statusBreakdown = [
    {
      label: "Pending",
      count: orderStats.pending,
    },
    {
      label: "Processing",
      count: orderStats.active,
    },
    {
      label: "Completed",
      count: orderStats.completed,
    },
    {
      label: "Cancelled",
      count: orderStats.cancelled,
    },
  ];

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
    <PageContainer maxWidth="6xl">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Dashboard"
          className="mb-2"
        />

        <p className="mb-6 text-sm text-(--color-text-muted)">
          Store overview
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

      {/* Overview metrics */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
          Overview
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total Orders"
            value={ordersLoading ? "—" : orderStats.total}
            description="All retrieved orders"
            icon={<ShoppingBag size={21} />}
          />

          <MetricCard
            title="Revenue"
            value={
              ordersLoading
                ? "—"
                : formatCurrency(orderStats.revenue)
            }
            description="Paid orders, less recorded refunds"
            icon={<CreditCard size={21} />}
          />

          <MetricCard
            title="Products"
            value={productsLoading ? "—" : productStats.total}
            description="Products in the catalogue"
            icon={<Package size={21} />}
          />

          <MetricCard
            title="Active Orders"
            value={ordersLoading ? "—" : orderStats.active}
            description="Orders currently being processed"
            icon={<Truck size={21} />}
          />
        </div>
      </section>

      {/* Order overview */}
      <section className="mt-10">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
          Order Overview
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Pending Orders"
            value={ordersLoading ? "—" : orderStats.pending}
            description="Awaiting confirmation"
            icon={<Clock3 size={21} />}
          />

          <MetricCard
            title="Completed Orders"
            value={ordersLoading ? "—" : orderStats.completed}
            description="Delivered or picked up"
            icon={<CheckCircle2 size={21} />}
          />

          <MetricCard
            title="Cancelled Orders"
            value={ordersLoading ? "—" : orderStats.cancelled}
            description="Orders marked as cancelled"
            icon={<XCircle size={21} />}
          />

          <MetricCard
            title="Pending Payments"
            value={
              ordersLoading ? "—" : orderStats.pendingPayments
            }
            description="Awaiting payment"
            icon={<CreditCard size={21} />}
          />
        </div>
      </section>

      {/* Product and payment summaries */}
      <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div
          className="
            rounded-2xl
            border
            border-(--color-border)
            bg-(--color-surface)
            p-5
            sm:p-6
          "
        >
          <div className="flex items-center gap-3">
            <Boxes size={21} />
            <h2 className="font-semibold">Inventory Overview</h2>
          </div>

          {productsLoading ? (
            <p className="mt-6 text-sm text-(--color-text-muted)">
              Loading inventory...
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-5">
              <div>
                <p className="text-2xl font-bold">
                  {productStats.totalVariants}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Total variants
                </p>
              </div>

              <div>
                <p className="text-2xl font-bold">
                  {productStats.outOfStock}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Out-of-stock variants
                </p>
              </div>

              <div>
                <p className="text-2xl font-bold">
                  {productStats.unavailable}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Unavailable variants
                </p>
              </div>
            </div>
          )}

          <Link
            to="/admin/products"
            className="
              mt-6
              inline-flex
              items-center
              gap-2
              text-sm
              font-medium
              text-(--color-text)
              transition-opacity
              hover:opacity-70
            "
          >
            Manage products
            <ArrowRight size={16} />
          </Link>
        </div>

        <div
          className="
            rounded-2xl
            border
            border-(--color-border)
            bg-(--color-surface)
            p-5
            sm:p-6
          "
        >
          <div className="flex items-center gap-3">
            <CreditCard size={21} />
            <h2 className="font-semibold">Payment Overview</h2>
          </div>

          {ordersLoading ? (
            <p className="mt-6 text-sm text-(--color-text-muted)">
              Loading payment information...
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-5">
              <div>
                <p className="text-2xl font-bold">
                  {orderStats.pendingPayments}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Pending payments
                </p>
              </div>

              <div>
                <p className="text-2xl font-bold">
                  {orderStats.failedPayments}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Failed payments
                </p>
              </div>

              <div>
                <p className="text-2xl font-bold">
                  {orderStats.refundedOrders}
                </p>
                <p className="mt-1 text-sm text-(--color-text-muted)">
                  Fully refunded orders
                </p>
              </div>
            </div>
          )}

          <Link
            to="/admin/payments"
            className="
              mt-6
              inline-flex
              items-center
              gap-2
              text-sm
              font-medium
              text-(--color-text)
              transition-opacity
              hover:opacity-70
            "
          >
            View payments
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Order status breakdown */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
            Order Status
          </h2>

          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-2 text-sm font-medium hover:opacity-70"
          >
            All orders
            <ArrowRight size={16} />
          </Link>
        </div>

        <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-5 sm:p-6">
          {ordersLoading ? (
            <p className="text-sm text-(--color-text-muted)">
              Loading order statistics...
            </p>
          ) : (
            <div className="space-y-5">
              {statusBreakdown.map((item) => {
                const percentage =
                  orderStats.total > 0
                    ? (item.count / orderStats.total) * 100
                    : 0;

                return (
                  <div key={item.label}>
                    <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                      <span className="font-medium">
                        {item.label}
                      </span>

                      <span className="text-(--color-text-muted)">
                        {item.count}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-(--color-surface-muted)">
                      <div
                        className="h-full rounded-full bg-(--color-accent) transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Delivery breakdown */}
      <section className="mt-10">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
          Fulfilment
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-5">
            <p className="text-sm text-(--color-text-muted)">
              Delivery orders
            </p>
            <p className="mt-2 text-2xl font-bold">
              {ordersLoading ? "—" : orderStats.deliveryOrders}
            </p>
          </div>

          <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-5">
            <p className="text-sm text-(--color-text-muted)">
              Pickup orders
            </p>
            <p className="mt-2 text-2xl font-bold">
              {ordersLoading ? "—" : orderStats.pickupOrders}
            </p>
          </div>
        </div>
      </section>

      {/* Recent orders */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-(--color-text-muted)">
            Recent Orders
          </h2>

          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-2 text-sm font-medium hover:opacity-70"
          >
            View all
            <ArrowRight size={16} />
          </Link>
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
                    to="/admin/orders"
                    className="
                      flex
                      flex-col
                      gap-3
                      px-5
                      py-4
                      transition-colors
                      hover:bg-(--color-surface-muted)
                      sm:flex-row
                      sm:items-center
                      sm:justify-between
                    "
                  >
                    <div>
                      <p className="font-semibold">
                        Order #{order.id}
                      </p>

                      <p className="mt-1 text-sm text-(--color-text-muted)">
                        {customer}
                      </p>

                      <p className="mt-1 text-xs text-(--color-text-muted)">
                        {formatDate(order.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                      <span
                        className={`
                          rounded-full
                          px-3
                          py-1
                          text-xs
                          font-medium
                          ${getStatusClasses(order.status)}
                        `}
                      >
                        {formatStatus(order.status)}
                      </span>

                      <span className="text-sm font-semibold">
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