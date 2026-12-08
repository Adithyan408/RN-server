import type { Types } from 'mongoose';
import { getRedisClient, isProductionRuntime, isRedisReady } from '../../config/redis.js';

export interface CachedCartItem {
  _id: Types.ObjectId | string;
  name: string;
  image: string | undefined;
  quantity: number;
  price: number;
  regularPrice: number;
  offerPrice: number | null;
}

export interface NormalizedCoupon {
  _id: Types.ObjectId | string;
  code: string;
  discount: number;
  minPurchase: number;
  maxDiscount: number | null;
  type: string;
  expiry: Date | string;
}

export interface PaymentState {
  cart: CachedCartItem[];
  subtotal: number;
  discount: number;
  shippingCharge: number;
  payableAmount: number;
  coupons: NormalizedCoupon[];
  selectedAddress?: Record<string, unknown> | null | undefined;
  appliedCoupon: string | null;
  couponType?: string | null | undefined;
  selectedPaymentMethod: string | null;
  razorpayOrderId: string | null;
  createdAt: number;
}

const PAYMENT_CACHE_KEY_PREFIX = 'readnest:payment:';
const PAYMENT_CACHE_TTL_SECONDS = Number(process.env.PAYMENT_CACHE_TTL_SECONDS) || 3600;

const paymentStateFallbackStore = new Map<string, PaymentState>();

const paymentKey = (userId: Types.ObjectId | string): string =>
  `${PAYMENT_CACHE_KEY_PREFIX}${userId.toString()}`;

const assertRedisInProduction = (): void => {
  if (isProductionRuntime() && !isRedisReady()) {
    throw new Error('Redis connection is unavailable for payment state cache.');
  }
};

/** Saves transient checkout/payment state for a user in Redis (dev falls back in-memory if Redis is offline). */
export const savePaymentState = async (
  userId: Types.ObjectId | string,
  state: PaymentState,
): Promise<void> => {
  assertRedisInProduction();

  if (isRedisReady()) {
    await getRedisClient().set(paymentKey(userId), JSON.stringify(state), {
      expiration: { type: 'EX', value: PAYMENT_CACHE_TTL_SECONDS },
    });
    return;
  }

  paymentStateFallbackStore.set(userId.toString(), state);
};

/** Retrieves transient checkout/payment state for a user. */
export const getPaymentState = async (
  userId: Types.ObjectId | string,
): Promise<PaymentState | null> => {
  assertRedisInProduction();

  if (isRedisReady()) {
    const raw = await getRedisClient().get(paymentKey(userId));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as PaymentState;
    } catch {
      return null;
    }
  }

  return paymentStateFallbackStore.get(userId.toString()) ?? null;
};

/** Clears any temporary payment/checkout cache state for a user. */
export const clearPaymentState = async (
  userId: Types.ObjectId | string,
): Promise<void> => {
  assertRedisInProduction();

  if (isRedisReady()) {
    await getRedisClient().del(paymentKey(userId));
    return;
  }

  paymentStateFallbackStore.delete(userId.toString());
};
