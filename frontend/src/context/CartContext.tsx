/* eslint-disable react-refresh/only-export-components */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { cartService } from "../services/cartService";

import type { Cart } from "../types/cart";

import { useAuth } from "./AuthContext";

interface CartContextType {
  cart: Cart | null;
  loading: boolean;
  error: string;
  itemCount: number;

  refreshCart: () => Promise<void>;

  addToCart: (
    variantId: number,
    quantity: number
  ) => Promise<void>;

  updateCart: (
    variantId: number,
    quantity: number
  ) => Promise<void>;

  removeItem: (
    variantId: number
  ) => Promise<void>;

  clearCart: () => Promise<void>;
}

const CartContext =
  createContext<CartContextType | undefined>(
    undefined
  );

export function CartProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [cart, setCart] =
    useState<Cart | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const { authenticated } = useAuth();

  /*
   * Refreshes the cart after cart actions
   * or when retrying a failed initial load.
   */
  const refreshCart = useCallback(async () => {
    const shouldShowLoading = cart === null;

    if (shouldShowLoading) {
      setLoading(true);
    }

    setError("");

    try {
      const data =
        await cartService.getCart();

      setCart(data);
    } catch {
      setError("Failed to load cart.");
    } finally {
      if (shouldShowLoading) {
        setLoading(false);
      }
    }
  }, [cart]);

  const addToCart = async (
    variantId: number,
    quantity: number
  ) => {
    await cartService.addToCart(
      variantId,
      quantity
    );

    await refreshCart();
  };

  const updateCart = async (
    variantId: number,
    quantity: number
  ) => {
    await cartService.updateCart(
      variantId,
      quantity
    );

    await refreshCart();
  };

  const removeItem = async (
    variantId: number
  ) => {
    await cartService.removeItem(
      variantId
    );

    await refreshCart();
  };

  const clearCart = async () => {
    await cartService.clearCart();

    await refreshCart();
  };

  /*
   * Initial/authentication-triggered cart load.
   */
  useEffect(() => {
    let cancelled = false;

    const loadCart = async () => {
      try {
        const data =
          await cartService.getCart();

        if (!cancelled) {
          setCart(data);
          setError("");
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load cart.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadCart();

    return () => {
      cancelled = true;
    };
  }, [authenticated]);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        error,
        itemCount:
          cart?.item_count ?? 0,

        refreshCart,
        addToCart,
        updateCart,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context =
    useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart must be used inside CartProvider."
    );
  }

  return context;
}