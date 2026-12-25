import api from "../api/axios";

import type {
  Category,
  CategoryWritePayload,
  InventoryAlert,
  PaginatedResponse,
  Product,
  ProductListParams,
  ProductSettings,
  ProductVariant,
  ProductWritePayload,
  ProductImage,
} from "../types/product";

export const productService = {
  // --------------------------------------------------
  // PRODUCTS
  // --------------------------------------------------

  async getProducts(
    params: ProductListParams = {}
  ): Promise<PaginatedResponse<Product>> {
    const response = await api.get("/products/", { params });
    return response.data;
  },

async getCatalogueProducts(
  params: ProductListParams = {}
): Promise<PaginatedResponse<Product>> {
  const response = await api.get("/products/catalogue/", {
    params,
  });

  return response.data;
},

async getCatalogueProduct(
  id: number | string
): Promise<Product> {
  const response = await api.get(
    `/products/catalogue/${id}/`
  );

  return response.data;
},

async updateCatalogueProduct(
  id: number,
  payload: ProductWritePayload
): Promise<Product> {
  const response = await api.patch(
    `/products/catalogue/${id}/`,
    payload
  );

  return response.data;
},

async getStorefrontProducts(): Promise<PaginatedResponse<Product>> {
  const pageSize = 100;
  let page = 1;

  const allProducts: Product[] = [];
  let firstResponse: PaginatedResponse<Product> | null = null;

  while (true) {
    const response = await api.get("/products/storefront/", {
      params: {
        page,
        page_size: pageSize,
      },
    });

    const data: PaginatedResponse<Product> = response.data;

    if (!firstResponse) {
      firstResponse = data;
    }

    allProducts.push(...data.results);

    if (!data.next) {
      break;
    }

    page += 1;
  }

  return {
    ...firstResponse!,
    count: allProducts.length,
    next: null,
    previous: null,
    results: allProducts,
  };
},

  async getProduct(id: number | string): Promise<Product> {
    const response = await api.get(`/products/${id}/`);
    return response.data;
  },

  async createProduct(
    payload: ProductWritePayload
  ): Promise<Product> {
    const response = await api.post(
      "/products/create/",
      payload
    );

    return response.data;
  },

  async updateProduct(
    id: number,
    payload: ProductWritePayload
  ): Promise<Product> {
    const response = await api.patch(
      `/products/${id}/`,
      payload
    );

    return response.data;
  },

  async activateProduct(id: number): Promise<Product> {
    const response = await api.post(
      `/products/${id}/activate/`
    );

    return response.data;
  },

  async deactivateProduct(id: number): Promise<Product> {
    const response = await api.post(
      `/products/${id}/deactivate/`
    );

    return response.data;
  },

  async archiveProduct(id: number): Promise<Product> {
    const response = await api.post(
      `/products/${id}/archive/`
    );

    return response.data;
  },

  async restoreProduct(id: number): Promise<Product> {
    const response = await api.post(
      `/products/${id}/restore/`
    );

    return response.data;
  },

  // --------------------------------------------------
  // CATEGORIES
  // --------------------------------------------------

  async getCategories(): Promise<Category[]> {
    const response = await api.get(
      "/products/categories/"
    );

    return response.data;
  },

  async createCategory(
    payload: CategoryWritePayload
  ): Promise<Category> {
    const response = await api.post(
      "/products/categories/",
      payload
    );

    return response.data;
  },

  async updateCategory(
    id: number,
    payload: CategoryWritePayload
  ): Promise<Category> {
    const response = await api.patch(
      `/products/categories/${id}/`,
      payload
    );

    return response.data;
  },

  // --------------------------------------------------
  // PRODUCT IMAGES
  // --------------------------------------------------

  async uploadProductImage(
    productId: number,
    file: File,
    options?: {
      is_primary?: boolean;
      display_order?: number;
    }
  ): Promise<ProductImage> {
    const formData = new FormData();

    formData.append("image", file);

    if (options?.is_primary !== undefined) {
      formData.append(
        "is_primary",
        String(options.is_primary)
      );
    }

    if (options?.display_order !== undefined) {
      formData.append(
        "display_order",
        String(options.display_order)
      );
    }

    const response = await api.post(
      `/products/${productId}/images/`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data;
  },

  async setPrimaryImage(
    productId: number,
    imageId: number
  ): Promise<ProductImage> {
    const response = await api.post(
      `/products/${productId}/images/${imageId}/primary/`
    );

    return response.data;
  },

  async archiveProductImage(
    productId: number,
    imageId: number
  ): Promise<ProductImage> {
    const response = await api.post(
      `/products/${productId}/images/${imageId}/archive/`
    );

    return response.data;
  },

  async restoreProductImage(
    productId: number,
    imageId: number
  ): Promise<ProductImage> {
    const response = await api.post(
      `/products/${productId}/images/${imageId}/restore/`
    );

    return response.data;
  },

  async reorderProductImages(
    productId: number,
    images: {
      id: number;
      display_order: number;
    }[]
  ): Promise<ProductImage[]> {
    const response = await api.patch(
      `/products/${productId}/images/reorder/`,
      { images }
    );

    return response.data;
  },

  // --------------------------------------------------
  // INVENTORY
  // --------------------------------------------------

  async getLowStockVariants(
    page?: number
  ): Promise<PaginatedResponse<ProductVariant>> {
    const response = await api.get(
      "/products/inventory/low-stock/",
      { params: { page } }
    );

    return response.data;
  },

  async adjustVariantStock(
    variantId: number,
    stock: number
  ): Promise<ProductVariant> {
    const response = await api.patch(
      `/products/inventory/variants/${variantId}/stock/`,
      { stock }
    );

    return response.data;
  },

  async getProductSettings(): Promise<ProductSettings> {
    const response = await api.get(
      "/products/inventory/settings/"
    );

    return response.data;
  },

  async updateProductSettings(
    payload: Partial<ProductSettings>
  ): Promise<ProductSettings> {
    const response = await api.patch(
      "/products/inventory/settings/",
      payload
    );

    return response.data;
  },

  // --------------------------------------------------
  // INVENTORY ALERTS
  // --------------------------------------------------

  async getInventoryAlerts(
    params?: {
      status?: "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
      type?: "LOW_STOCK" | "OUT_OF_STOCK";
      page?: number;
    }
  ): Promise<PaginatedResponse<InventoryAlert>> {
    const response = await api.get(
      "/products/inventory/alerts/",
      { params }
    );

    return response.data;
  },

  async acknowledgeInventoryAlert(
    alertId: number
  ): Promise<InventoryAlert> {
    const response = await api.post(
      `/products/inventory/alerts/${alertId}/acknowledge/`
    );

    return response.data;
  },

  async resolveInventoryAlert(
    alertId: number
  ): Promise<InventoryAlert> {
    const response = await api.post(
      `/products/inventory/alerts/${alertId}/resolve/`
    );

    return response.data;
  },
};