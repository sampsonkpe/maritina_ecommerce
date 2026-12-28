export interface Customer {
  id: number;
  username: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  email_verified: boolean;
  email_verified_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;

  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  total_spent: string;
}

export interface CustomerPayment {
  id: number;
  order_id: number | null;
  reference: string;
  refund_reference: string | null;
  amount: string;
  payment_method: string | null;
  status: string;
  provider: string;
  refunded_amount: string;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerOrderItem {
  id: number;
  product_name: string;
  variant_name: string | null;
  unit_price: string;
  quantity: number;
  subtotal: string;
}

export interface CustomerOrderStatusHistory {
  old_status: string | null;
  new_status: string;
  created_at: string;
}

export interface CustomerOrder {
  id: number;
  user: number | null;
  guest_full_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  guest_address: string | null;
  user_email: string | null;

  subtotal: string;
  delivery_fee: string;
  total_amount: string;

  delivery_type: string;
  delivery_type_display: string;
  status: string;
  payment_status: string;
  payment_reference: string | null;
  payment_method: string | null;

  paid_at: string | null;
  refunded_amount: string;
  refund_status: string | null;
  cancellation_refund_status: string | null;

  address: number | null;
  address_text: string;
  items: CustomerOrderItem[];

  created_at: string;
  updated_at: string;

  status_history?: CustomerOrderStatusHistory[];
}

export interface CustomerDetail extends Customer {
  orders: CustomerOrder[];
  payments: CustomerPayment[];
}

export interface CustomerListParams {
  search?: string;
  active?: boolean;
  email_verified?: boolean;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface PaginatedCustomers {
  count: number;
  next: string | null;
  previous: string | null;
  results: Customer[];
}

export interface CreateCustomerPayload {
  username?: string;
  full_name: string;
  email?: string;
  phone?: string;
  password: string;
}

export interface UpdateCustomerPayload {
  username?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  password?: string;
}

export interface BulkCustomerStatusPayload {
  customer_ids: number[];
  is_active: boolean;
}