import '../../../config/env.js';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { getParam } from '../../../shared/utils/request.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { orderRepository } from '../orders/order.repository.js';
import { productRepository } from '../products/product.repository.js';
import { paymentRepository } from './payment.repository.js';
import type {
  CreatePaymentAttemptInput,
  PaymentAttemptDocument,
  RetryVerifyBody,
} from './payment.types.js';

const razorpay = new Razorpay({
  key_id: process.env.RAZO_API_KEY ?? '',
  key_secret: process.env.RAZO_KEY_SECRET ?? '',
});

export const createPaymentAttempt = async (
  input: CreatePaymentAttemptInput,
): Promise<PaymentAttemptDocument> => {
  return paymentRepository.createAttempt(input);
};

export const retryPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const attemptId = getParam(req.params.attemptId);
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false });
      return;
    }

    if (!attemptId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Attempt ID required' });
      return;
    }

    const attempt = await paymentRepository.findFailedByIdAndUserPopulated(attemptId, userId);

    if (!attempt) {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        message: 'Retry session expired',
      });
      return;
    }

    const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
    if (Date.now() - new Date(attempt.createdAt ?? 0).getTime() > SEVEN_DAYS) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Retry period expired',
      });
      return;
    }

    if (attempt.retryCount >= 3) {
      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Maximum retry attempts reached',
      });
      return;
    }

    for (const item of attempt.items) {
      if (!item.product || item.product.stock < item.quantity) {
        res.json({
          success: false,
          message: `${item.productName ?? 'Product'} is out of stock`,
        });
        return;
      }
    }

    const razorpayOrder = await razorpay.orders.create({
      amount: attempt.finalPayable * 100,
      currency: 'INR',
      receipt: `retry_${attempt._id}_${Date.now()}`,
    });

    attempt.razorpayOrderId = razorpayOrder.id;
    attempt.retryCount += 1;
    await attempt.save();

    res.json({
      success: true,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
    });
  } catch (error) {
    console.error('Retry Payment Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const verifyRetryPayment = async (req: Request, res: Response): Promise<void> => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      attemptId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body as Partial<RetryVerifyBody>;

    if (!attemptId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      await session.abortTransaction();
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Missing fields' });
      return;
    }

    const attempt = await paymentRepository.findByIdPopulatedWithSession(attemptId, session);

    if (!attempt || attempt.status !== 'failed') {
      await session.abortTransaction();
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Invalid attempt' });
      return;
    }

    if (attempt.expiresAt < new Date()) {
      attempt.status = 'expired';
      await attempt.save({ session });
      await session.commitTransaction();

      res.status(HttpStatus.BAD_REQUEST).json({
        success: false,
        message: 'Payment retry window expired',
      });
      return;
    }

    const sign = `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSign = crypto
      .createHmac('sha256', process.env.RAZO_KEY_SECRET ?? '')
      .update(sign)
      .digest('hex');

    if (expectedSign !== razorpay_signature) {
      await session.abortTransaction();
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'Verification failed' });
      return;
    }

    for (const item of attempt.items) {
      if (!item.product || item.product.stock < item.quantity) {
        await session.abortTransaction();
        res.status(HttpStatus.BAD_REQUEST).json({
          success: false,
          message: `${item.productName ?? 'Product'} is out of stock`,
        });
        return;
      }
    }

    const orderItems = attempt.items.map((item) => {
      const product = item.product!;
      return {
        product: product._id,
        category: product.category,
        productName: product.productName,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        subtotal: item.unitPrice * item.quantity,
        productImage: item.productImage ?? product.productImage,
        stock: product.stock - item.quantity,
      };
    });

    const createdOrder = await orderRepository.createWithSession(
      {
        user: attempt.user,
        items: orderItems,
        subtotal: attempt.subtotal,
        discount: attempt.discount,
        shippingCharge: attempt.shippingCharge,
        finalPayable: attempt.finalPayable,
        couponCode: attempt.couponCode,
        paymentMethod: attempt.paymentMethod ?? 'Razorpay',
        paymentStatus: 'paid',
        status: 'processing',
      },
      session,
    );

    for (const item of attempt.items) {
      await productRepository.decrementStockIfAvailable(
        item.product!._id,
        item.quantity,
        session,
      );
    }

    attempt.status = 'converted';
    attempt.convertedOrder = createdOrder._id;
    await attempt.save({ session });

    await paymentRepository.deleteOtherFailedAttempts(attempt.user, attempt._id, session);

    await session.commitTransaction();
    session.endSession();

    res.json({
      success: true,
      orderId: createdOrder._id,
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    console.error('Retry Payment Verify Error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};
