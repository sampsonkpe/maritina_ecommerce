import api from "../api/axios";

import type {
  Customer,
  CustomerDetail,
  CustomerListParams,
  PaginatedCustomers,
  CreateCustomerPayload,
  UpdateCustomerPayload,
  BulkCustomerStatusPayload,
} from "../types/customer";

const BASE_URL = "/auth/admin/customers/";

export const customerService = {
  async getCustomers(
    params: CustomerListParams = {}
  ): Promise<PaginatedCustomers> {
    const response = await api.get<PaginatedCustomers>(
      BASE_URL,
      { params }
    );

    return response.data;
  },

  async getCustomer(id: number): Promise<CustomerDetail> {
    const response = await api.get<CustomerDetail>(
      `${BASE_URL}${id}/`
    );

    return response.data;
  },

  async createCustomer(
    payload: CreateCustomerPayload
  ): Promise<Customer> {
    const response = await api.post<Customer>(
      `${BASE_URL}create/`,
      payload
    );

    return response.data;
  },

  async updateCustomer(
    id: number,
    payload: UpdateCustomerPayload
  ): Promise<Customer> {
    const response = await api.patch<Customer>(
      `${BASE_URL}${id}/`,
      payload
    );

    return response.data;
  },

  async updateCustomerStatuses(
    payload: BulkCustomerStatusPayload
  ): Promise<{
    detail: string;
    updated_count: number;
    is_active: boolean;
  }> {
    const response = await api.patch(
      `${BASE_URL}bulk-status/`,
      payload
    );

    return response.data;
  },
};