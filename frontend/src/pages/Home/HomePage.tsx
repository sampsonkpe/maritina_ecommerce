import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import ReviewBand from "../../components/reviews/ReviewBand";
import ProductCard from "../../components/products/ProductCard";
import LoadingState from "../../components/common/LoadingState";
import OptimizedImage from "../../components/common/OptimizedImage";

import { productService } from "../../services/productService";
import { siteContentService } from "../../services/siteContentService";

import type { Product } from "../../types/product";
import type { Category } from "../../types/category";
import type { SiteImage } from "../../types/siteContent";

const FEATURED_PRODUCT_IDS = {
  fingerFoods: 4,
  localBeverages: 5,
  grills: 8,
  additional: 3,
};

const CATEGORY_NUMBERS: Record<string, string> = {
  "Finger Foods": "01",
  "Local Beverages": "02",
  Grills: "03",
};

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  const [siteImages, setSiteImages] = useState<SiteImage[]>([]);
  const [loadingSiteImages, setLoadingSiteImages] = useState(true);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const productsData = await productService.getProducts();

        const featuredProductIds = Object.values(
          FEATURED_PRODUCT_IDS
        );

        const featuredProducts = featuredProductIds
          .map((id) =>
            productsData.results.find(
              (product: Product) => product.id === id
            )
          )
          .filter(
            (product): product is Product =>
              product !== undefined
          );

        setProducts(featuredProducts);
      } catch (error) {
        console.error(error);
      } finally {
        setLoadingProducts(false);
      }
    };

    loadProducts();
  }, []);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const categoriesData =
          await productService.getCategories();

        setCategories(categoriesData);
      } catch (error) {
        console.error(error);
      } finally {
        setLoadingCategories(false);
      }
    };

    loadCategories();
  }, []);

  useEffect(() => {
    const loadSiteImages = async () => {
      try {
        const images = await siteContentService.getSiteImages();

        setSiteImages(images);
      } catch (error) {
        console.error(error);
      } finally {
        setLoadingSiteImages(false);
      }
    };

    loadSiteImages();
  }, []);

  const heroImage = siteImages.find(
    (image) => image.image_type === "HERO"
  );

  const teamImage = siteImages.find(
    (image) => image.image_type === "TEAM"
  );

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-(--color-border)">
        <div className="mx-auto grid min-h-[calc(60vh-4rem)] max-w-7xl items-center gap-12 px-6 py-14 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-20">
          <div className="relative z-10 mx-auto max-w-2xl text-center">
            <p className="mb-5 text-sm font-medium uppercase tracking-[0.3em] text-(--color-text-muted)">
              KAHWƐ by Maritina Foods
            </p>

            <h1 className="text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl xl:text-8xl">
              A taste of
              <br />
              Ghana,
              <br />
              delivered.
            </h1>

            <p className="mx-auto mt-7 max-w-xl text-base leading-7 text-(--color-text-muted) sm:text-lg">
              Authentic Ghanaian snacks, drinks and grills made
              for every moment. Discover your favourites and
              have them delivered to you.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/products"
                className="rounded-full border border-(--color-border) bg-(--color-text) px-7 py-3.5 text-sm font-medium text-(--color-background) transition-opacity hover:opacity-80"
              >
                Shop Now
              </Link>

              <a
                href="#categories"
                className="rounded-full border border-(--color-border) px-7 py-3.5 text-sm font-medium transition-colors hover:bg-(--color-surface-muted)"
              >
                Explore Categories
              </a>
            </div>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="relative h-105 w-80 overflow-hidden rounded-4xl border border-(--color-border) sm:h-110 sm:w-84 lg:h-130 lg:w-110">
              {!loadingSiteImages && heroImage && (
                <OptimizedImage
                  src={heroImage.image}
                  alt="Ghanaian snacks and local beverage"
                  priority
                  className="h-full w-full object-cover object-[70%_center]"
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section
        id="categories"
        className="mx-auto max-w-7xl border-b border-(--color-border) px-6 py-20 lg:px-8 lg:py-24"
      >
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-4 text-sm font-medium uppercase tracking-[0.3em] text-(--color-text-muted)">
            Explore KAHWƐ
          </p>

          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
            Something for every craving.
          </h2>
        </div>

        {loadingCategories ? (
          <LoadingState message="Loading categories..." />
        ) : categories.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-3">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/products?category=${category.id}`}
                className="group relative flex min-h-105 flex-col justify-between overflow-hidden rounded-3xl"
              >
                {category.image && (
                  <OptimizedImage
                    src={category.image}
                    alt={category.name}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                )}

                <div className="absolute inset-0 bg-black/25 transition-opacity duration-300 group-hover:opacity-15" />

                <div className="relative z-10 p-8">
                  <p className="text-sm uppercase tracking-[0.25em] text-white">
                    {CATEGORY_NUMBERS[category.name] ??
                      String(category.id).padStart(2, "0")}
                  </p>

                  <h3 className="mt-4 text-3xl font-semibold tracking-tight text-white">
                    {category.name}
                  </h3>

                  {category.description && (
                    <p className="mt-3 max-w-xs text-sm leading-6 text-white/80">
                      {category.description}
                    </p>
                  )}
                </div>

                <span className="relative z-10 mb-8 mr-8 flex h-11 w-11 items-center justify-center self-end rounded-full border border-white/70 text-white transition-transform duration-300 group-hover:translate-x-1">
                  <ArrowRight
                    size={18}
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="py-12 text-center text-(--color-text-muted)">
            No categories are available at the moment.
          </p>
        )}
      </section>

      {/* Featured Products */}
      <section className="border-b border-(--color-border)">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-24">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.3em] text-(--color-text-muted)">
              Made for the moment
            </p>

            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Favourites worth trying.
            </h2>

            <p className="mt-6 max-w-2xl text-base leading-7 text-(--color-text-muted) sm:text-lg">
              From something small to something satisfying,
              discover a few KAHWƐ favourites made to be enjoyed
              whenever the craving hits.
            </p>
          </div>

          {loadingProducts ? (
            <LoadingState message="Loading products..." />
          ) : products.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                />
              ))}
            </div>
          ) : (
            <p className="py-12 text-center text-(--color-text-muted)">
              No products are available at the moment.
            </p>
          )}
        </div>
      </section>

      {/* KAHWƐ Story */}
      <section className="border-b border-(--color-border)">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-24">
          <div className="grid overflow-hidden rounded-4xl border border-(--color-border) lg:grid-cols-2">
            <div className="min-h-105 overflow-hidden sm:min-h-125 lg:min-h-145">
              {!loadingSiteImages && teamImage && (
                <OptimizedImage
                  src={teamImage.image}
                  alt="The KAHWƐ by Maritina Foods team"
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="flex flex-col items-center justify-center p-8 text-center sm:p-12 lg:p-16">
              <p className="mb-5 text-sm font-medium uppercase tracking-[0.3em] text-(--color-text-muted)">
                About KAHWƐ
              </p>

              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
                Ghanaian taste, made with care.
              </h2>

              <p className="mt-6 max-w-xl text-base leading-7 text-(--color-text-muted) sm:text-lg">
                KAHWƐ brings together the flavours people know
                and love, from traditional Ghanaian snacks and
                refreshing local beverages to freshly prepared
                grills.
              </p>

              <p className="mt-5 max-w-xl text-base leading-7 text-(--color-text-muted) sm:text-lg">
                Proudly brought to you by Maritina Foods, KAHWƐ
                makes it simple to discover your favourites, order
                with ease and enjoy them wherever you are.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-(--color-border)">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-24">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.3em] text-(--color-text-muted)">
              How It Works
            </p>

            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Good food, without the fuss.
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-(--color-border) p-7 text-center sm:p-8">
              <p className="text-sm font-medium text-(--color-text-muted)">
                01
              </p>

              <h3 className="mt-6 text-2xl font-semibold tracking-tight">
                Choose
              </h3>

              <p className="mt-3 text-sm leading-6 text-(--color-text-muted)">
                Browse our snacks, drinks and grills and choose
                your favourites.
              </p>
            </div>

            <div className="rounded-3xl border border-(--color-border) p-7 text-center sm:p-8">
              <p className="text-sm font-medium text-(--color-text-muted)">
                02
              </p>

              <h3 className="mt-6 text-2xl font-semibold tracking-tight">
                Order
              </h3>

              <p className="mt-3 text-sm leading-6 text-(--color-text-muted)">
                Add what you want to your cart and complete your
                order securely.
              </p>
            </div>

            <div className="rounded-3xl border border-(--color-border) p-7 text-center sm:p-8">
              <p className="text-sm font-medium text-(--color-text-muted)">
                03
              </p>

              <h3 className="mt-6 text-2xl font-semibold tracking-tight">
                We prepare
              </h3>

              <p className="mt-3 text-sm leading-6 text-(--color-text-muted)">
                We'll prepare your order with care and get it ready
                for you.
              </p>
            </div>

            <div className="rounded-3xl border border-(--color-border) p-7 text-center sm:p-8">
              <p className="text-sm font-medium text-(--color-text-muted)">
                04
              </p>

              <h3 className="mt-6 text-2xl font-semibold tracking-tight">
                Enjoy
              </h3>

              <p className="mt-3 text-sm leading-6 text-(--color-text-muted)">
                Choose delivery or pickup and enjoy your KAHWƐ
                favourites.
              </p>
            </div>
          </div>

          <div className="mt-8 flex justify-center lg:justify-end">
            <Link
              to="/products"
              className="group inline-flex items-center gap-2 text-sm font-medium"
            >
              Explore the Menu

              <ArrowRight
                size={18}
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-b border-(--color-border)">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8 lg:py-24">
          <div className="rounded-4xl border border-(--color-border) bg-(--color-surface-muted) px-8 py-16 text-center sm:px-12 lg:px-16 lg:py-20">
            <p className="mb-5 text-sm font-medium uppercase tracking-[0.3em] text-(--color-text-muted)">
              Ready when you are
            </p>

            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              A taste of Ghana is just a few clicks away.
            </h2>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-(--color-text-muted) sm:text-lg">
              Discover your favourites, place your order and enjoy
              KAHWƐ wherever you are.
            </p>

            <div className="mt-10">
              <Link
                to="/products"
                className="group inline-flex items-center gap-2 rounded-full border border-(--color-border) bg-(--color-text) px-7 py-3.5 text-sm font-medium text-(--color-background) transition-opacity hover:opacity-80"
              >
                Explore the Menu

                <ArrowRight
                  size={18}
                  aria-hidden="true"
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <ReviewBand />
    </>
  );
}