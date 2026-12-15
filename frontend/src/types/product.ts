export interface Category {
  id: number;
  name: string;
  description: string;
  image: string | null;
  is_active: boolean;
  is_archived: boolean;
}

export interface ProductImage {
  id: number;
  product: number;
  image: string;
  is_primary: boolean;
  is_archived: boolean;
  display_order: number;
  created_at: string;
}

export interface ProductVariant {
  id: number;
  product: number;
  name: string;
  price: string;
  stock: number;
  low_stock_threshold: number | null;
  effective_low_stock_threshold: number;
  is_available: boolean;
  reserved_stock: number;
  available_stock: number;
  is_low_stock: boolean;
}

/**
 * Complete product representation returned by the API.
 */
export interface Product {
  id: number;
  category: number;
  name: string;
  description: string;
  image: string | null;
  is_active: boolean;
  is_archived: boolean;
  created_at: string;
  images: ProductImage[];
  variants: ProductVariant[];
}

/**
 * Variant input accepted when creating or updating a product.
 * Existing variants include an ID; new variants do not.
 */
export interface ProductVariantInput {
  id?: number;
  name?: string;
  price?: string;
  stock?: number;
  low_stock_threshold?: number | null;
}

export interface ProductWritePayload {
  category?: number;
  name?: string;
  description?: string;
  image?: string | null;
  is_active?: boolean;
  is_archived?: boolean;
  variants?: ProductVariantInput[];
}

export interface CategoryWritePayload {
  name?: string;
  description?: string;
  image?: string | null;
  is_active?: boolean;
  is_archived?: boolean;
}

/**
 * Query parameters supported by ProductListView.
 */
export interface ProductListParams {
  search?: string;
  category?: number;
  is_active?: boolean;
  is_archived?: boolean;
  ordering?: "created_at" | "-created_at" | "name" | "-name";
  page?: number;
}

/**
 * StandardResultsSetPagination response.
 */
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ProductSettings {
  low_stock_threshold: number;
}

export interface InventoryAlert {
  id: number;
  product_name: string;
  variant: number;
  variant_name: string;
  alert_type: "LOW_STOCK" | "OUT_OF_STOCK";
  status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
  stock_at_creation: number;
  threshold_at_creation: number;
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
}