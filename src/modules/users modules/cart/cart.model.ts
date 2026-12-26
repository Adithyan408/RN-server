import mongoose, { Schema } from 'mongoose';
import type { ICart } from './cart.types.js';

const cartSchema = new Schema<ICart>({
  userId: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'User',
  },
  items: [
    {
      productId: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
      },
      quantity: { type: Number, default: 1 },
    },
  ],
  inactiveItems: [
    {
      productId: { type: Schema.Types.ObjectId, ref: 'Product' },
      quantity: Number,
      reason: String,
    },
  ],
});

cartSchema.index({ userId: 1 });

const Cart = mongoose.model<ICart>('Cart', cartSchema);

export default Cart;
