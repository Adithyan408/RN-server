import type { HydratedDocument, Types } from 'mongoose';

export type OrderItemStatus =
  | 'ordered'
  | 'placed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type ReturnStatus = 'none' | 'requested' | 'approved' | 'rejected';

export type RefundStatus = 'none' | 'initiated' | 'completed';

export type OrderPaymentMethod = 'COD' | 'Razorpay' | 'WALLET';

export type OrderPaymentStatus = 'pending' | 'paid' | 'failed';

export type OrderStatus =
  | 'processing'
  | 'partially_cancelled'
  | 'cancelled'
  | 'completed'
  | 'Return_Requested';

export interface OrderAddressSnapshot {
  addressLabel?: string | undefined;
  houseName?: string | undefined;
  houseNumber?: number | undefined;
  street?: string | undefined;
  city?: string | undefined;
  post?: string | undefined;
  district?: string | undefined;
  state?: string | undefined;
  pincode?: number | string | undefined;
  phone?: string | undefined;
  altPhone?: string | undefined;
}

export interface IOrderItem {
  _id?: Types.ObjectId;
  product: Types.ObjectId;
  category: string;
  productName?: string | undefined;
  regularPrice?: number | undefined;
  unitPrice?: number | undefined;
  quantity: number;
  subtotal?: number | undefined;
  shippingShare?: number | undefined;
  couponDiscount?: number | undefined;
  finalAmount?: number | undefined;
  stock: number;
  productImage: string[];
  status: OrderItemStatus;
  returnStatus: ReturnStatus;
  returnReason?: string | undefined;
  adminReturnNote?: string | undefined;
  cancelledAt?: Date | undefined;
  returnedAt?: Date | undefined;
  refundAmount?: number | undefined;
  refundStatus: RefundStatus;
}

export interface IOrder {
  orderId: string;
  user: Types.ObjectId;
  items: Types.DocumentArray<IOrderItem>;
  total?: number | undefined;
  subtotal?: number | undefined;
  discount?: number | undefined;
  shippingCharge?: number | undefined;
  payableAmount?: number | undefined;
  finalPayable?: number | undefined;
  couponCode?: string | null | undefined;
  paymentMethod: OrderPaymentMethod;
  paymentId?: string | null | undefined;
  razorpayOrderId?: string | null | undefined;
  paymentStatus: OrderPaymentStatus;
  address?: OrderAddressSnapshot | null | undefined;
  status: OrderStatus;
  shippingRefunded: boolean;
  couponAdjusted: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type OrderDocument = HydratedDocument<IOrder>;

export type OrderLean = Omit<IOrder, 'items'> & {
  _id: Types.ObjectId;
  items: Array<IOrderItem & { _id: Types.ObjectId }>;
};

export interface ReturnOrderBody {
  returnReason?: string;
}

export interface OrderSearchQuery {
  search?: string;
}
