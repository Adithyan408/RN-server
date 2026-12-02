import type { Types } from 'mongoose';
import Address from './address.model.js';
import type { AddressBody, AddressDocument, IAddressLean } from './address.types.js';

export const addressRepository = {
  async findByUserId(userId: string | Types.ObjectId): Promise<AddressDocument | null> {
    return Address.findOne({ userId });
  },

  async findByUserIdLean(userId: string | Types.ObjectId): Promise<IAddressLean | null> {
    return Address.findOne({ userId }).lean<IAddressLean>().exec();
  },

  async findAllByUserId(userId: string | Types.ObjectId): Promise<AddressDocument[]> {
    return Address.find({ userId });
  },

  async createForUser(
    userId: string | Types.ObjectId,
    addresses: AddressBody[] = [],
  ): Promise<AddressDocument> {
    return Address.create({ userId, addresses });
  },
};
