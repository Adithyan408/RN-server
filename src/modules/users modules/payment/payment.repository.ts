import type { ClientSession, Types } from 'mongoose';
import PaymentAttempt from './payment.model.js';
import type {
  CreatePaymentAttemptInput,
  PaymentAttemptDocument,
  PopulatedPaymentAttemptDocument,
} from './payment.types.js';

export const paymentRepository = {
  async createAttempt(input: CreatePaymentAttemptInput): Promise<PaymentAttemptDocument> {
    const { user, items, totals, couponCode, paymentMethod, failureReason } = input;
    return PaymentAttempt.create({
      user,
      items,
      ...totals,
      ...(couponCode !== undefined ? { couponCode } : {}),
      ...(paymentMethod === 'Razorpay' || paymentMethod === 'WALLET'
        ? { paymentMethod }
        : {}),
      failureReason,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
  },

  async findRecentFailedByUser(
    userId: Types.ObjectId | string,
    since: Date,
  ): Promise<PaymentAttemptDocument | null> {
    return PaymentAttempt.findOne({
      user: userId,
      status: 'failed',
      createdAt: { $gte: since },
    });
  },

  async findFailedByIdAndUserPopulated(
    attemptId: string,
    userId: Types.ObjectId | string,
  ): Promise<PopulatedPaymentAttemptDocument | null> {
    return PaymentAttempt.findOne({
      _id: attemptId,
      user: userId,
      status: 'failed',
    })
      .populate('items.product')
      .exec() as Promise<PopulatedPaymentAttemptDocument | null>;
  },

  async findByIdPopulatedWithSession(
    attemptId: string,
    session: ClientSession,
  ): Promise<PopulatedPaymentAttemptDocument | null> {
    return PaymentAttempt.findById(attemptId)
      .populate('items.product')
      .session(session)
      .exec() as Promise<PopulatedPaymentAttemptDocument | null>;
  },

  async deleteOtherFailedAttempts(
    userId: Types.ObjectId,
    excludeAttemptId: Types.ObjectId,
    session: ClientSession,
  ): Promise<void> {
    await PaymentAttempt.deleteMany(
      {
        user: userId,
        status: 'failed',
        _id: { $ne: excludeAttemptId },
      },
      { session },
    );
  },
};
