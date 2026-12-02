export const PAYMENT_SAFE_ROUTES = [
  '/checkout/payment',
  '/apply-coupon',
  '/remove-coupon',
  '/save-payment-method',
  '/create-razorpay-order',
  '/verify-razorpay-payment',
  '/pay-with-wallet',
  '/place-order',
  '/payment-failed',
] as const;

export const DEFAULT_SHIPPING_DEDUCTION = 20;
