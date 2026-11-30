import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { orderService } from "../../services/orderService";

import type { Order } from "../../types/order";

import PageContainer from "../../components/common/PageContainer";
import PageHeader from "../../components/common/PageHeader";
import LoadingState from "../../components/common/LoadingState";
import Alert from "../../components/common/Alert";
import SectionTitle from "../../components/common/SectionTitle";
import Button from "../../components/common/Button";

import OrderItemsList from "../../components/orders/OrderItemsList";
import OrderSummary from "../../components/orders/OrderSummary";
import OrderTracking from "../../components/orders/OrderTracking";

const ACTIVE_REFUND_STATUSES = [
  "PENDING",
  "PROCESSING",
  "NEEDS_ATTENTION",
];

export default function OrderTrackingPage() {
  const { orderId } = useParams<{
    orderId: string;
  }>();

  const [order, setOrder] =
    useState<Order | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  /*
   * Load the order when the page opens
   * or when the order ID changes.
   */
  useEffect(() => {
    let cancelled = false;

    const loadOrder = async () => {
      if (!orderId) {
        setError("Order not found.");
        setLoading(false);
        return;
      }

      const parsedOrderId = Number(orderId);

      if (!Number.isInteger(parsedOrderId)) {
        setError("Order not found.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setOrder(null);

      try {
        const data =
          await orderService.getOrder(
            parsedOrderId
          );

        if (cancelled) {
          return;
        }

        setOrder(data);
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error(error);

        setError(
          "Failed to load order."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadOrder();

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  /*
   * Automatically refresh the order while
   * its cancellation refund is being processed.
   */
  useEffect(() => {
    if (
      !order ||
      !ACTIVE_REFUND_STATUSES.includes(
        order.cancellation_refund_status ?? ""
      )
    ) {
      return;
    }

    const parsedOrderId = Number(orderId);

    if (!Number.isInteger(parsedOrderId)) {
      return;
    }

    let cancelled = false;
    let refreshing = false;

    const refreshOrder = async () => {
      if (refreshing) {
        return;
      }

      refreshing = true;

      try {
        const data =
          await orderService.getOrder(
            parsedOrderId
          );

        if (!cancelled) {
          setOrder(data);
        }
      } catch (error) {
        console.error(
          "Failed to refresh order:",
          error
        );
      } finally {
        refreshing = false;
      }
    };

    const interval = window.setInterval(
      refreshOrder,
      20000
    );

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    orderId,
    order,
    order?.cancellation_refund_status,
    order?.status,
  ]);

  if (loading) {
    return (
      <LoadingState
        message="Loading order..."
        fullPage
      />
    );
  }

  if (error || !order) {
    return (
      <PageContainer>
        <div className="mx-auto max-w-3xl">
          <Alert
            message={
              error || "Order not found."
            }
          />

          <Button
            to="/orders"
            variant="secondary"
            rounded="full"
            className="mb-6 inline-flex items-center gap-2"
          >
            <ArrowLeft
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
            />
            Back to Orders
          </Button>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="mx-auto max-w-3xl">
        {/* Back */}
        <Button
          to="/orders"
          variant="secondary"
          rounded="full"
          className="mb-6 inline-flex items-center gap-2"
        >
          <ArrowLeft
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
          />
          Back to Orders
        </Button>

        {/* Page Header */}
        <PageHeader
          title={`Order #${order.id}`}
        />

        {/* Tracking */}
        <section>
          <OrderTracking order={order} />
        </section>

        {/* Items */}
        <section className="mt-10">
          <SectionTitle>
            Items
          </SectionTitle>

          <div
            className="
              mt-4
              rounded-3xl
              border
              border-(--color-border)
              bg-(--color-surface)
              p-5
              sm:p-6
            "
          >
            <OrderItemsList
              items={order.items}
            />
          </div>
        </section>

        {/* Summary */}
        <section className="mt-8">
          <SectionTitle>
            Order Summary
          </SectionTitle>

          <div className="mt-4">
            <OrderSummary
              subtotal={order.subtotal}
              deliveryFee={order.delivery_fee}
              total={order.total_amount}
              refundedAmount={
                order.refunded_amount
              }
              refundStatus={
                order.refund_status
              }
            />
          </div>
        </section>

        {/* Fulfilment */}
        <section className="mt-8">
          <SectionTitle>
            {order.status === "CANCELLED"
              ? "Fulfilment Status"
              : order.delivery_type === "DELIVERY"
                ? "Delivery Status"
                : "Pickup Status"}
          </SectionTitle>

          <div
            className="
              mt-4
              rounded-3xl
              border
              border-(--color-border)
              bg-(--color-surface)
              p-5
              sm:p-6
            "
          >
            {order.status === "CANCELLED" ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-(--color-text)">
                  This order has been cancelled.
                </p>

                {order.payment_status === "REFUNDED" ? (
                  <p className="text-sm text-(--color-text-muted)">
                    Your payment has been successfully refunded.
                  </p>
                ) : (
                  <p className="text-sm text-(--color-text-muted)">
                    Please check your payment details for the latest refund status.
                  </p>
                )}
              </div>
            ) : order.delivery_type === "DELIVERY" ? (
              <>
                {order.address_text ? (
                  <p className="text-sm text-(--color-text-muted)">
                    {order.status === "DELIVERED"
                      ? "Your order has been delivered to: "
                      : "Your order is currently being processed for delivery. Delivery to: "}

                    <span className="font-medium text-(--color-text)">
                      {order.address_text}
                    </span>
                  </p>
                ) : (
                  <p className="text-sm text-(--color-text-muted)">
                    {order.status === "DELIVERED"
                      ? "Your order has been delivered."
                      : "Your order is currently being processed for delivery."}
                  </p>
                )}

                {!order.address_text && (
                  <p className="mt-3 text-sm text-(--color-text-muted)">
                    Delivery address unavailable.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-(--color-text-muted)">
                {order.status === "PICKED_UP" ? (
                  "Your order has been picked up."
                ) : (
                  <>
                    Your order will be ready for collection once it reaches{" "}
                    <span className="font-medium text-(--color-text)">
                      Ready for Pickup
                    </span>
                    .
                  </>
                )}
              </p>
            )}
          </div>
        </section>
      </div>
    </PageContainer>
  );
}