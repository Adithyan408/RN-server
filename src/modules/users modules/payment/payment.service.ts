import '../../../config/env.js';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import Razorpay from 'razorpay';
import { ERROR_MESSAGES } from '../../../shared/constants/errorMessages.js';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { invalidateCatalogCache } from '../../../shared/utils/catalogCache.js';
import { normalizeCoupons, type RawCouponLike } from '../../../shared/utils/couponNormal.js';
import { calculateBestOfferPrice } from '../../../shared/utils/offer.js';
import {
  clearPaymentState,
  getPaymentState,
  savePaymentState,
} from '../../../shared/utils/paymentCache.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { addressRepository } from '../address/address.repository.js';
import { cartRepository } from '../cart/cart.repository.js';
import { categoryRepository } from '../categories/category.repository.js';
import { orderRepository } from '../orders/order.repository.js';
import { productRepository } from '../products/product.repository.js';
import type { ProductLean } from '../products/product.types.js';
import { userRepository } from '../user/user.repository.js';
import { walletRepository } from '../wallet/wallet.repository.js';
import { paymentRepository } from './payment.repository.js';
import { createPaymentAttempt } from './paymentAttempt.service.js';
import type {
  ApplyCouponBody,
  CouponDocLike,
  OrderPlacedBody,
  PaymentLoadQuery,
  SavePaymentMethodBody,
  VerifyRazorpayBody,
} from './payment.types.js';
import Coupon from '../../admin modules/coupon/coupon.model.js';
import couponUsage from '../../admin modules/coupon/couponUsage.model.js';
import ReferralReward from '../user/referralReward.model.js';

const razorpay = new Razorpay({
  key_id: process.env.RAZO_API_KEY ?? '',
  key_secret: process.env.RAZO_KEY_SECRET ?? '',
});

const calculateOffer = async (
  product: ProductLean,
): Promise<{ finalPrice: number; offerPrice: number | null; regularPrice: number }> => {
  const now = new Date();
  const regularPrice = product.regularPrice;
  const categoryDoc = await categoryRepository.findByName(product.category);
  const { offerPrice, finalPrice } = calculateBestOfferPrice(
    regularPrice,
    product.offer,
    categoryDoc?.offer,
    now,
  );

  return {
    finalPrice,
    offerPrice,
    regularPrice,
  };
};

export const loadPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const query = req.query as PaymentLoadQuery;
    const retryType = query.retry;

    if (!retryType) {
      await clearPaymentState(userId);
    }

    if (retryType === 'redis') {
      const cached = await getPaymentState(userId);
      if (!cached) {
        sendApiRedirect(req, res, '/orders?error=retry-expired');
        return;
      }

      const userData = await userRepository.findByIdLean(userId);
      const addressDoc = await addressRepository.findByUserIdLean(userId);
      const addresses = addressDoc?.addresses ?? [];

      const selectedAddress =
        addresses.find((a) => a._id.toString() === req.session.selectedAddressId) ||
        addresses.find((a) => a.addressLabel === 'Home') ||
        addresses[0] ||
        null;

      const walletDoc = await walletRepository.findByUserIdLean(userId);
      const walletBalance = walletDoc?.balance ?? 0;
      const isWalletUsable = walletBalance >= cached.payableAmount;

      sendApiResponse(res, 'payment', {
        user: userData,
        addresses,
        selectedAddress,
        cart: cached.cart,
        subtotal: cached.subtotal,
        discount: cached.discount,
        shippingCharge: cached.shippingCharge,
        payableAmount: cached.payableAmount,
        coupons: cached.coupons,
        totalAmount: cached.subtotal,
        walletBalance,
        isWalletUsable,
        razorpayOrderId: cached.razorpayOrderId,
        appliedCoupon: cached.appliedCoupon,
        selectedPaymentMethod: cached.selectedPaymentMethod,
      });
      return;
    }

    if (retryType === 'db') {
      const orderId = query.orderId;
      if (!orderId) {
        sendApiRedirect(req, res, '/orders');
        return;
      }

      const order = await orderRepository.findFailedByOrderAndUserLean(orderId, userId);

      if (!order) {
        sendApiRedirect(req, res, '/orders');
        return;
      }

      let coupons: RawCouponLike[] = [];
      let appliedCoupon: string | null = null;
      let discount = order.discount ?? 0;

      if (order.couponCode) {
        const coupon = (await Coupon.findOne({
          code: order.couponCode,
        }).lean()) as CouponDocLike | null;

        if (coupon) {
          const alreadyUsed = await couponUsage.findOne({
            userId,
            couponId: coupon._id,
            used: true,
            orderId: { $ne: order._id },
          });

          if (!alreadyUsed) {
            coupons = [coupon];
            appliedCoupon = coupon.code;
          } else {
            coupons = [];
            appliedCoupon = null;
            discount = 0;
          }
        }
      }

      for (const item of order.items) {
        const product = await productRepository.findByIdLean(item.product);
        if (!product || product.stock < item.quantity) {
          sendApiRedirect(req, res, `/orders/${order.orderId}?error=item-unavailable`);
          return;
        }
      }

      const cart = order.items.map((item) => ({
        _id: item.product,
        name: item.productName ?? '',
        image: item.productImage?.[0],
        quantity: item.quantity,
        price: item.unitPrice ?? 0,
        regularPrice: item.unitPrice ?? 0,
        offerPrice: null,
      }));

      const subtotal = order.subtotal ?? 0;
      const shippingCharge = order.shippingCharge ?? 0;

      await savePaymentState(userId, {
        cart,
        subtotal,
        discount,
        shippingCharge,
        payableAmount: subtotal - discount + shippingCharge,
        coupons: normalizeCoupons(coupons),
        appliedCoupon,
        selectedPaymentMethod: order.paymentMethod || null,
        razorpayOrderId: null,
        createdAt: Date.now(),
      });

      sendApiRedirect(req, res, '/checkout/payment?retry=redis');
      return;
    }

    const userData = await userRepository.findByIdLean(userId);
    const redisFallback = await getPaymentState(userId);

    if (redisFallback) {
      const addressDoc = await addressRepository.findByUserIdLean(userId);
      const addresses = addressDoc?.addresses ?? [];

      const selectedAddress =
        addresses.find((a) => a._id.toString() === req.session.selectedAddressId) ||
        addresses.find((a) => a.addressLabel === 'Home') ||
        addresses[0] ||
        null;

      const walletDoc = await walletRepository.findByUserIdLean(userId);
      const walletBalance = walletDoc?.balance ?? 0;
      const isWalletUsable = walletBalance >= redisFallback.payableAmount;

      sendApiResponse(res, 'payment', {
        user: userData,
        addresses,
        selectedAddress,
        cart: redisFallback.cart,
        subtotal: redisFallback.subtotal,
        discount: redisFallback.discount,
        shippingCharge: redisFallback.shippingCharge,
        payableAmount: redisFallback.payableAmount,
        coupons: redisFallback.coupons,
        totalAmount: redisFallback.subtotal,
        walletBalance,
        isWalletUsable,
        razorpayOrderId: redisFallback.razorpayOrderId,
        appliedCoupon: redisFallback.appliedCoupon,
        selectedPaymentMethod: redisFallback.selectedPaymentMethod,
      });
      return;
    }

    const fullCart = await cartRepository.findByUserIdPopulatedLean(userId);
    const cartItems = (fullCart?.items ?? []).filter((i) => Boolean(i.productId));

    const cart = await Promise.all(
      cartItems.map(async (i) => {
        const offer = await calculateOffer(i.productId);
        return {
          _id: i.productId._id,
          name: i.productId.productName,
          image: i.productId.productImage?.[0],
          quantity: i.quantity,
          price: offer.finalPrice,
          regularPrice: offer.regularPrice,
          offerPrice: offer.offerPrice,
        };
      }),
    );

    if (cart.length === 0) {
      sendApiRedirect(req, res, '/cart');
      return;
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shippingCharge = 20;
    const payableAmount = subtotal + shippingCharge;
    const now = new Date();

    const coupons = (await Coupon.find({
      expiry: { $gte: now },
    }).lean()) as CouponDocLike[];

    const referralRewards = (await ReferralReward.find({
      referrerId: userId,
      used: false,
    }).select('couponCode')) as Array<{ couponCode: string }>;

    const availableReferralCodes = referralRewards.map((r) => r.couponCode);

    const usedCoupons = (await couponUsage
      .find({ userId, used: true })
      .select('couponId')
      .lean()) as Array<{ couponId: Types.ObjectId }>;

    const usedCouponIds = usedCoupons.map((c) => c.couponId.toString());

    const applicableCoupons = coupons.filter((coupon) => {
      const couponId = coupon._id.toString();
      const minPurchase = coupon.minPurchase || 0;

      if (usedCouponIds.includes(couponId)) return false;
      if (subtotal < minPurchase) return false;

      if (coupon.type === 'referral') {
        if (!availableReferralCodes.includes(coupon.code)) return false;
        if (coupon.userId?.toString() !== userId.toString()) return false;
      }

      return true;
    });

    const normalizedCoupons = normalizeCoupons(applicableCoupons);

    const addressDoc = await addressRepository.findByUserIdLean(userId);
    const addresses = addressDoc?.addresses ?? [];

    const selectedAddress =
      addresses.find((a) => a._id.toString() === req.session.selectedAddressId) ||
      addresses.find((a) => a.addressLabel === 'Home') ||
      addresses[0] ||
      null;

    await savePaymentState(userId, {
      cart,
      subtotal,
      discount: 0,
      shippingCharge,
      payableAmount,
      coupons: normalizedCoupons,
      selectedAddress: selectedAddress as unknown as Record<string, unknown> | null,
      appliedCoupon: null,
      selectedPaymentMethod: null,
      razorpayOrderId: null,
      createdAt: Date.now(),
    });

    const walletDoc = await walletRepository.findByUserIdLean(userId);
    const walletBalance = walletDoc?.balance ?? 0;
    const isWalletUsable = walletBalance >= payableAmount;

    sendApiResponse(res, 'payment', {
      user: userData,
      addresses,
      selectedAddress,
      cart,
      subtotal,
      discount: 0,
      totalAmount: subtotal,
      shippingCharge,
      payableAmount,
      coupons: normalizedCoupons,
      walletBalance,
      isWalletUsable,
      selectedPaymentMethod: undefined,
      appliedCoupon: undefined,
    });
  } catch (error) {
    console.log('Load Payment Error:', error);
    sendApiResponse(res, 'notFound', {}, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const { coupon } = req.body as Partial<ApplyCouponBody>;
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        message: ERROR_MESSAGES.AUTH.UNAUTHORIZED,
      });
      return;
    }

    if (!coupon || !coupon.trim()) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Coupon code is required',
      });
      return;
    }

    const code = coupon.trim().toUpperCase();
    const cached = await getPaymentState(userId);
    if (!cached) {
      res
        .status(HttpStatus.BAD_REQUEST)
        .json({ success: false, message: 'Payment session expired' });
      return;
    }

    const couponDoc = (await Coupon.findOne({
      code,
      $or: [{ type: 'general' }, { type: 'referral', userId }],
    }).lean()) as CouponDocLike | null;

    if (!couponDoc) {
      res.json({ success: false, message: 'Invalid coupon' });
      return;
    }

    if (couponDoc.expiry < new Date()) {
      res.json({ success: false, message: 'Coupon expired' });
      return;
    }

    if (cached.subtotal < couponDoc.minPurchase) {
      res.json({
        success: false,
        message: `Minimum purchase ₹${couponDoc.minPurchase} required`,
      });
      return;
    }

    if (couponDoc.type === 'referral') {
      const reward = await ReferralReward.findOne({
        referrerId: userId,
        couponCode: couponDoc.code,
        used: false,
      });

      if (!reward) {
        res.json({
          success: false,
          message: 'Invalid or already used referral coupon',
        });
        return;
      }
    }

    const alreadyUsed = await couponUsage.findOne({
      userId,
      couponId: couponDoc._id,
      used: true,
    });

    if (alreadyUsed) {
      res.json({
        success: false,
        message: 'You have already used this coupon',
      });
      return;
    }

    const percentageDiscount = Math.round((couponDoc.discount / 100) * cached.subtotal);

    const maxAllowedDiscount =
      couponDoc.maxDiscount !== null &&
      Number.isFinite(couponDoc.maxDiscount) &&
      couponDoc.maxDiscount > 0
        ? couponDoc.maxDiscount
        : percentageDiscount;

    const discountValue = Math.min(percentageDiscount, maxAllowedDiscount);
    const payableAmount = cached.subtotal + cached.shippingCharge - discountValue;

    await savePaymentState(userId, {
      ...cached,
      discount: discountValue,
      payableAmount,
      appliedCoupon: code,
      couponType: couponDoc.type,
    });

    req.session.discountValue = discountValue;
    req.session.payableAmount = payableAmount;
    req.session.appliedCoupon = code;

    res.json({
      success: true,
      discount: discountValue,
      finalAmount: payableAmount,
    });
  } catch (error) {
    console.error('Apply Coupon Error:', error);
    res.json({
      success: false,
      message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
    });
  }
};

export const orderPlaced = async (req: Request, res: Response): Promise<void> => {
  const reservedProducts: Array<{ productId: Types.ObjectId | string; quantity: number }> = [];
  let payableAmount = 0;
  let paymentMode: string | null = null;
  let paymentId: string | null = null;
  let userId: Types.ObjectId | string | undefined;

  try {
    userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const cached = await getPaymentState(userId);
    if (!cached) {
      sendApiRedirect(req, res, '/cart?error=payment-expired');
      return;
    }

    const { cart, subtotal, discount, shippingCharge, appliedCoupon, razorpayOrderId } = cached;
    const query = req.query as PaymentLoadQuery;
    const body = req.body as OrderPlacedBody;

    payableAmount = cached.payableAmount;
    paymentMode = query.payment ?? body.paymentMode ?? cached.selectedPaymentMethod ?? null;
    paymentId = req.session.razorpayPaymentId ?? null;

    if (paymentMode === 'Razorpay' && !req.session.paymentSuccess) {
      sendApiRedirect(req, res, '/payment-failed?reason=Payment not completed');
      return;
    }

    if (appliedCoupon) {
      const couponDoc = (await Coupon.findOne({ code: appliedCoupon })) as CouponDocLike | null;

      if (couponDoc) {
        if (couponDoc.type === 'referral') {
          const reward = await ReferralReward.findOneAndUpdate(
            { referrerId: userId, couponCode: couponDoc.code, used: false },
            { used: true, usedAt: new Date() },
            { new: true },
          );

          if (!reward) throw new Error('INVALID_COUPON');
        } else {
          await couponUsage.findOneAndUpdate(
            { userId, couponId: couponDoc._id },
            { used: true, usedAt: new Date() },
            { upsert: true },
          );
        }
      }
    }

    const cartItems: Array<{
      product: Types.ObjectId | string;
      productName: string;
      category: string;
      regularPrice: number;
      unitPrice: number;
      quantity: number;
      subtotal: number;
      productImage: string[];
      stock: number;
      couponDiscount?: number;
      finalAmount?: number;
    }> = [];

    for (const item of cart) {
      const updatedProduct = await productRepository.decrementStockIfAvailable(
        item._id,
        item.quantity,
      );

      if (!updatedProduct) {
        throw new Error('OUT_OF_STOCK');
      }

      reservedProducts.push({
        productId: item._id,
        quantity: item.quantity,
      });

      cartItems.push({
        product: item._id,
        productName: item.name,
        category: updatedProduct.category,
        regularPrice: item.regularPrice,
        unitPrice: item.price,
        quantity: item.quantity,
        subtotal: item.price * item.quantity,
        productImage: item.image ? [item.image] : [],
        stock: updatedProduct.stock,
      });
    }

    if (discount > 0 && cartItems.length > 0) {
      const total = cartItems.reduce((s, i) => s + i.subtotal, 0);
      let remaining = discount;

      cartItems.forEach((item, idx) => {
        const itemDiscount =
          idx === cartItems.length - 1
            ? remaining
            : Math.round((item.subtotal / total) * discount);

        remaining -= itemDiscount;
        item.couponDiscount = itemDiscount;
        item.finalAmount = item.subtotal - itemDiscount;
      });
    } else {
      cartItems.forEach((item) => {
        item.couponDiscount = 0;
        item.finalAmount = item.subtotal;
      });
    }

    const userData = await userRepository.findByIdLean(userId);
    const addressDoc = await addressRepository.findByUserIdLean(userId);
    const addresses = addressDoc?.addresses ?? [];

    const selectedAddress =
      cached.selectedAddress ||
      addresses.find((a) => a.addressLabel === 'Home') ||
      addresses[0] ||
      null;

    const newOrder = await orderRepository.create({
      user: userId,
      items: cartItems,
      total: subtotal,
      discount,
      couponCode: appliedCoupon || null,
      shippingCharge,
      payableAmount,
      paymentId,
      paymentMethod: paymentMode,
      paymentStatus:
        paymentMode === 'Razorpay' || paymentMode === 'WALLET' ? 'paid' : 'pending',
      status: 'processing',
      address: selectedAddress ? { ...selectedAddress } : null,
      finalPayable: payableAmount,
      razorpayOrderId,
    });

    newOrder.orderId = `RN${newOrder._id.toString().slice(-6).toUpperCase()}`;
    await newOrder.save();

    await clearPaymentState(userId);
    await cartRepository.deleteByUserId(userId);
    await invalidateCatalogCache();

    req.session.paymentSuccess = null;
    req.session.razorpayPaymentId = null;
    req.session.appliedCoupon = null;
    req.session.discountValue = null;

    sendApiResponse(res, 'placed', {
      user: userData,
      addresses,
      selectedAddress,
      totalAmount: payableAmount,
      orderId: newOrder.orderId,
    });
  } catch (error) {
    console.error('Order Error:', error);

    for (const r of reservedProducts) {
      await productRepository.incrementStock(r.productId, r.quantity);
    }

    if (error instanceof Error && error.message === 'OUT_OF_STOCK' && userId) {
      if (paymentMode === 'WALLET') {
        await walletRepository.refundOutOfStock(userId, payableAmount);
      }

      if (paymentMode === 'Razorpay' && paymentId) {
        await razorpay.payments.refund(paymentId, {
          amount: payableAmount * 100,
        });
      }

      await clearPaymentState(userId);
      sendApiRedirect(req, res, '/cart?error=out-of-stock-refunded');
      return;
    }

    sendApiResponse(res, 'notFound', {}, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const paymentFailed = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const cached = await getPaymentState(userId);

    if (!cached) {
      sendApiResponse(res, 'failedPayment', {
        user: req.session.user,
        reason: 'Your payment session has expired. Please place the order again.',
        retryUrl: '/cart',
        retryExpired: true,
      });
      return;
    }

    const query = req.query as PaymentLoadQuery;
    const paymentMethod = query.paymentMethod || cached.selectedPaymentMethod;

    if (paymentMethod) {
      await savePaymentState(userId, {
        ...cached,
        selectedPaymentMethod: paymentMethod,
      });
    }

    const existingAttempt = await paymentRepository.findRecentFailedByUser(
      userId,
      new Date(Date.now() - 5 * 60 * 1000),
    );

    const attemptItems = [];

    for (const item of cached.cart) {
      const productDoc = await productRepository.findCategoryByIdLean(item._id);

      attemptItems.push({
        product: item._id,
        productName: item.name,
        category: productDoc?.category || 'Unknown',
        regularPrice: item.regularPrice || item.price,
        unitPrice: item.price,
        quantity: item.quantity,
        subtotal: item.price * item.quantity,
        productImage: item.image ? [item.image] : [],
        stock: item.quantity,
      });
    }

    if (!existingAttempt) {
      await createPaymentAttempt({
        user: userId,
        items: attemptItems,
        totals: {
          subtotal: cached.subtotal,
          discount: cached.discount,
          shippingCharge: cached.shippingCharge,
          finalPayable: cached.payableAmount,
        },
        couponCode: cached.appliedCoupon || null,
        paymentMethod,
        failureReason: query.reason || 'Payment failed due to gateway error',
      });
    }

    await orderRepository.create({
      user: userId,
      items: attemptItems.map((i) => ({
        product: i.product,
        productName: i.productName,
        category: i.category,
        regularPrice: i.regularPrice,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        subtotal: i.subtotal,
        productImage: i.productImage,
        stock: i.stock,
        couponDiscount: 0,
        finalAmount: i.subtotal,
      })),
      subtotal: cached.subtotal,
      discount: cached.discount,
      shippingCharge: cached.shippingCharge,
      finalPayable: cached.payableAmount,
      couponCode: cached.appliedCoupon || null,
      paymentMethod,
      paymentStatus: 'failed',
      status: 'processing',
      address: cached.selectedAddress || null,
    });

    req.session.paymentSuccess = null;
    req.session.razorpayPaymentId = null;

    sendApiResponse(res, 'failedPayment', {
      user: req.session.user,
      reason: query.reason || 'Your payment could not be completed.',
      retryUrl: '/checkout/payment?retry=true',
      retryExpired: false,
      payableAmount: cached.payableAmount,
    });
  } catch (error) {
    console.error('Payment Failed Controller Error:', error);
    sendApiResponse(res, 'notFound', {}, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const createRazorpayOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        message: ERROR_MESSAGES.AUTH.UNAUTHORIZED,
      });
      return;
    }

    const cached = await getPaymentState(userId);

    if (!cached) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Payment session expired. Please try again.',
      });
      return;
    }

    const razorpayOrder = await razorpay.orders.create({
      amount: cached.payableAmount * 100,
      currency: 'INR',
      receipt: `order_${Date.now()}`,
    });

    await savePaymentState(userId, {
      ...cached,
      razorpayOrderId: razorpayOrder.id,
    });

    res.json({
      success: true,
      order: {
        id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });
  } catch (error) {
    console.error('Razorpay Order Fetch Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Unable to fetch payment order',
    });
  }
};

export const verifyRazorpayPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body as Partial<VerifyRazorpayBody>;

    const cached = await getPaymentState(userId);

    if (!cached) {
      sendApiRedirect(req, res, '/payment-failed?reason=Payment session expired');
      return;
    }

    if (cached.razorpayOrderId !== razorpay_order_id) {
      sendApiRedirect(req, res, '/payment-failed?reason=Invalid payment order');
      return;
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      sendApiRedirect(req, res, '/payment-failed?reason=Payment verification failed');
      return;
    }

    const sign = `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSign = crypto
      .createHmac('sha256', process.env.RAZO_KEY_SECRET ?? '')
      .update(sign)
      .digest('hex');

    if (expectedSign !== razorpay_signature) {
      req.session.paymentSuccess = null;
      req.session.razorpayPaymentId = null;

      sendApiRedirect(req, res, '/payment-failed?reason=Payment verification failed');
      return;
    }

    req.session.paymentSuccess = true;
    req.session.razorpayPaymentId = razorpay_payment_id;

    res.json({ success: true });
  } catch (error) {
    console.error('Payment Verification Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const postRemoveCoupon = async (req: Request, res: Response): Promise<void> => {
  const userId = extractSessionUserId(req.session.user);
  if (!userId) {
    res.json({ success: false });
    return;
  }

  const cached = await getPaymentState(userId);
  if (!cached) {
    res.json({ success: false });
    return;
  }

  const payableAmount = cached.subtotal + cached.shippingCharge;

  await savePaymentState(userId, {
    ...cached,
    appliedCoupon: null,
    discount: 0,
    payableAmount,
  });

  res.json({
    success: true,
    payableAmount,
    discount: 0,
  });
};

export const savePaymentMethod = async (req: Request, res: Response): Promise<void> => {
  const userId = extractSessionUserId(req.session.user);
  const { method } = req.body as Partial<SavePaymentMethodBody>;

  if (!userId || !method) {
    res.json({ success: false });
    return;
  }

  const cached = await getPaymentState(userId);
  if (!cached) {
    res.json({ success: false });
    return;
  }

  await savePaymentState(userId, {
    ...cached,
    selectedPaymentMethod: method,
  });

  res.json({ success: true });
};
