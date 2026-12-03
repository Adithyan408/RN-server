import type {
  IOrder,
  OrderDocument,
  OrderItemStatus,
  OrderLean,
  OrderStatus,
} from '../../users modules/orders/order.types.js';

export type {
  IOrder,
  OrderDocument,
  OrderItemStatus,
  OrderLean,
  OrderStatus,
};

export interface AdminOrderListQuery {
  search?: string;
  status?: string;
  page?: string;
}

export interface AdminOrderStatusBody {
  status: OrderStatus;
}

export interface AdminOrderItemStatusBody {
  status: OrderItemStatus;
}

export interface AdminRejectReturnBody {
  note: string;
}
