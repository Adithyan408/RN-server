import mongoose, { Schema } from 'mongoose';
import type { IAddress, IAddressItem } from './address.types.js';

const addressItemSchema = new Schema<IAddressItem>({
  addressLabel: {
    type: String,
    enum: ['Home', 'Office', 'Other'],
    default: 'Home',
    required: true,
  },
  houseName: {
    type: String,
    required: true,
  },
  houseNumber: {
    type: Number,
  },
  street: {
    type: String,
  },
  post: {
    type: String,
    required: true,
  },
  district: {
    type: String,
    required: true,
    enum: [
      'Thiruvananthapuram',
      'Kollam',
      'Pathanamthitta',
      'Alappuzha',
      'Kottayam',
      'Idukki',
      'Ernakulam',
      'Thrissur',
      'Palakkad',
      'Malappuram',
      'Kozhikode',
      'Wayanad',
      'Kannur',
      'Kasaragod',
    ],
  },
  state: {
    type: String,
    required: true,
  },
  pincode: {
    type: Number,
    required: true,
  },
  phone: {
    type: String,
    required: true,
  },
  altPhone: {
    type: String,
    required: true,
  },
});

const addressSchema = new Schema<IAddress>({
  userId: {
    type: Schema.Types.ObjectId,
    required: true,
  },
  addresses: [addressItemSchema],
});

addressSchema.index({ userId: 1 });

const Address = mongoose.model<IAddress>('Address', addressSchema);

export default Address;
