import type { Types } from 'mongoose';
import { addressRepository } from '../address/address.repository.js';
import type { AddressBody, AddressDocument, IAddressLean } from '../address/address.types.js';
import { cartRepository } from '../cart/cart.repository.js';
import type { PopulatedCartLean } from '../cart/cart.types.js';
import { userRepository } from '../user/user.repository.js';
import type { UserLean } from '../user/user.types.js';

export const checkoutRepository = {
  async findUserByIdLean(userId: string | Types.ObjectId): Promise<UserLean | null> {
    return userRepository.findByIdLean(userId);
  },

  async findPopulatedCartLean(
    userId: string | Types.ObjectId,
  ): Promise<PopulatedCartLean | null> {
    return cartRepository.findByUserIdPopulatedLean(userId);
  },

  async findAddressDoc(userId: string | Types.ObjectId): Promise<AddressDocument | null> {
    return addressRepository.findByUserId(userId);
  },

  async findAddressDocLean(userId: string | Types.ObjectId): Promise<IAddressLean | null> {
    return addressRepository.findByUserIdLean(userId);
  },

  async createAddressDoc(
    userId: string | Types.ObjectId,
    addresses: AddressBody[],
  ): Promise<AddressDocument> {
    return addressRepository.createForUser(userId, addresses);
  },

  async updateCartItemQuantity(
    userId: string | Types.ObjectId,
    productId: string,
    quantity: number,
  ): Promise<void> {
    await cartRepository.updateItemQuantity(userId, productId, quantity);
  },
};
