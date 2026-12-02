import type { HydratedDocument, Types } from 'mongoose';
import type { ProductLean } from '../products/product.types.js';

export type AttemptPaymentMethod = 'Razorpay' | 'WALLET';
export type AttemptStatus = 'failed' | 'converted' | 'expired';

export interface IPaymentAttemptItem {
  product: Types.ObjectId;
  productName?: string | undefined;
  productImage?: string[] | undefined;
  quantity: number;
  unitPrice: number;
}

export interface IPaymentAttempt {
  user: Types.ObjectId;
  items: IPaymentAttemptItem[];
  subtotal: number;
  discount: number;
  shippingCharge: number;
  finalPayable: number;
  couponCode?: string | null | undefined;
  paymentMethod?: AttemptPaymentMethod | undefined;
  failureReason?: string | undefined;
  gatewayOrderId?: string | undefined;
  gatewayPaymentId?: string | undefined;
  razorpayOrderId?: string | undefined;
  convertedOrder?: Types.ObjectId | undefined;
  retryCount: number;
  status: AttemptStatus;
  expiresAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export type PaymentAttemptDocument = HydratedDocument<IPaymentAttempt>;

export interface PopulatedAttemptItem {
  product: ProductLean | null;
  productName?: string | undefined;
  productImage?: string[] | undefined;
  quantity: number;
  unitPrice: number;
}

export type PopulatedPaymentAttemptDocument = Omit<PaymentAttemptDocument, 'items'> & {
  items: PopulatedAttemptItem[];
};

export interface CreatePaymentAttemptInput {
  user: Types.ObjectId | string;
  items: Array<{
    product: Types.ObjectId | string;
    productName?: string;
    productImage?: string[];
    quantity: number;
    unitPrice: number;
  }>;
  totals: {
    subtotal: number;
    discount: number;
    shippingCharge: number;
    finalPayable: number;
  };
  couponCode?: string | null;
  paymentMethod?: string | null;
  failureReason: string;
}

export interface PaymentLoadQuery {
  retry?: string;
  orderId?: string;
  payment?: string;
  paymentMethod?: string;
  reason?: string;
}

export interface ApplyCouponBody {
  coupon: string;
}

export interface OrderPlacedBody {
  paymentMode?: string;
}

export interface VerifyRazorpayBody {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface SavePaymentMethodBody {
  method: string;
}

export interface RetryVerifyBody {
  attemptId: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface CouponDocLike {
  _id: Types.ObjectId;
  code: string;
  discount: number;
  minPurchase: number;
  maxDiscount: number | null;
  type: string;
  userId?: Types.ObjectId;
  expiry: Date;
}
