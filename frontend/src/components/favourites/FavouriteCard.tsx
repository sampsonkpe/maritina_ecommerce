import { useEffect, useRef, useState } from "react";
import { Heart, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { useCart } from "../../context/CartContext";
import { favouriteService } from "../../services/favouriteService";

import OptimizedImage from "../common/OptimizedImage";

import type { FavouriteItem } from "../../types/favourite";
import { formatCurrency } from "../../utils/currency";

interface FavouriteCardProps {
  item: FavouriteItem;
  onRemove: (variantId: number) => void;
}

export default function FavouriteCard({
  item,
  onRemove,
}: FavouriteCardProps) {
  const { addToCart } = useCart();

  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (successTimer.current) {
        clearTimeout(successTimer.current);
      }
    };
  }, []);

  const handleRemove = async () => {
    if (removing) return;

    setError(null);
    setRemoving(true);

    try {
      await favouriteService.removeFromFavourites(
        item.variant.id
      );

      onRemove(item.variant.id);
    } catch (error) {
      console.error("Failed to remove favourite:", error);
      setError("Unable to remove this favourite. Please try again.");
    } finally {
      setRemoving(false);
    }
  };

  const handleAddToCart = async () => {
    if (
      adding ||
      added ||
      !item.variant.is_available
    ) {
      return;
    }

    setError(null);
    setAdding(true);

    try {
      await addToCart(item.variant.id, 1);

      setAdded(true);

      successTimer.current = setTimeout(() => {
        setAdded(false);
        successTimer.current = null;
      }, 2000);
    } catch (error) {
      console.error("Failed to add favourite to cart:", error);
      setError("Unable to add this product to your cart. Please try again.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <article
      className="
        group
        flex
        h-full
        flex-col
        overflow-hidden
        rounded-4xl
        border
        border-(--color-border)
        bg-(--color-background)
      "
    >
      {/* Product Image */}
      <div className="relative aspect-square shrink-0 overflow-hidden bg-(--color-surface-muted)">
        <Link
          to={`/products/${item.variant.product_id}`}
          className="block h-full w-full"
          aria-label={`View ${item.variant.product_name}`}
        >
          {item.variant.product_image ? (
            <OptimizedImage
              src={item.variant.product_image}
              alt={item.variant.product_name}
              className="
                block
                h-full
                w-full
                object-cover
                transition-transform
                duration-700
                ease-out
                group-hover:scale-[1.04]
              "
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="text-sm text-(--color-text-muted)">
                No image available
              </span>
            </div>
          )}
        </Link>

        {/* Remove from Favourites */}
        <button
          type="button"
          onClick={handleRemove}
          disabled={removing}
          aria-label={`Remove ${item.variant.product_name} ${item.variant.name} from Favourites`}
          title="Remove from Favourites"
          aria-busy={removing}
          className="
            absolute
            right-5
            top-5
            inline-flex
            h-11
            w-11
            items-center
            justify-center
            rounded-full
            border
            border-(--color-border)
            bg-(--color-background)
            text-(--color-text)
            transition-opacity
            duration-200
            hover:opacity-60
            disabled:cursor-not-allowed
            disabled:opacity-40
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-(--color-accent)
            focus-visible:ring-offset-2
            focus-visible:ring-offset-(--color-background)
          "
        >
          <Heart
            size={20}
            strokeWidth={1.8}
            fill="currentColor"
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Product Information */}
      <div
        className="
          flex
          flex-1
          flex-col
          items-center
          p-6
          text-center
          sm:p-7
        "
      >
        <Link
          to={`/products/${item.variant.product_id}`}
          className="
            h-12
            line-clamp-2
            text-base
            font-semibold
            leading-6
            tracking-tight
            transition-opacity
            hover:opacity-60
            sm:h-14
            sm:text-lg
            sm:leading-7
          "
        >
          {item.variant.product_name}
        </Link>

        {/* Variant */}
        <div className="mt-1 h-12">
          <p className="line-clamp-2 text-sm leading-6 text-(--color-text-muted)">
            {item.variant.name}
          </p>
        </div>

        {/* Price */}
        <div className="mt-3 h-5">
          <p className="text-sm font-semibold">
            {formatCurrency(item.variant.price)}
          </p>
        </div>

        {/* Cart Action */}
        <div className="mt-5 flex w-full justify-center">
          {item.variant.is_available ? (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={adding || added}
              className="
                group/action
                inline-flex
                items-center
                gap-2
                rounded-(--radius-full)
                border
                border-(--color-border)
                px-6
                py-3
                text-sm
                font-medium
                transition-colors
                hover:bg-(--color-surface-muted)
                disabled:cursor-not-allowed
                disabled:opacity-40
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-(--color-accent)
                focus-visible:ring-offset-2
                focus-visible:ring-offset-(--color-background)
              "
            >
              {added
                ? "Added to Cart"
                : adding
                  ? "Adding..."
                  : "Add to Cart"}

              {!adding && !added && (
                <ArrowRight
                  size={18}
                  aria-hidden="true"
                  className="
                    transition-transform
                    duration-300
                    group-hover/action:translate-x-1
                  "
                />
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="
                inline-flex
                cursor-not-allowed
                items-center
                justify-center
                rounded-(--radius-full)
                border
                border-(--color-border)
                px-6
                py-3
                text-sm
                font-medium
                text-(--color-text-muted)
              "
            >
              Out of Stock
            </button>
          )}
        </div>

        {/* Action Error */}
        {error && (
          <p
            role="alert"
            className="mt-4 text-xs leading-5 text-(--color-error)"
          >
            {error}
          </p>
        )}
      </div>
    </article>
  );
}