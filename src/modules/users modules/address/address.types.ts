import type { HydratedDocument, Types } from 'mongoose';

export type AddressLabel = 'Home' | 'Office' | 'Other';

export type KeralaDistrict =
  | 'Thiruvananthapuram'
  | 'Kollam'
  | 'Pathanamthitta'
  | 'Alappuzha'
  | 'Kottayam'
  | 'Idukki'
  | 'Ernakulam'
  | 'Thrissur'
  | 'Palakkad'
  | 'Malappuram'
  | 'Kozhikode'
  | 'Wayanad'
  | 'Kannur'
  | 'Kasaragod';

export interface IAddressItem {
  _id?: Types.ObjectId;
  addressLabel: AddressLabel;
  houseName: string;
  houseNumber?: number | undefined;
  street?: string | undefined;
  post: string;
  district: KeralaDistrict;
  state: string;
  pincode: number;
  phone: string;
  altPhone: string;
}

export interface IAddress {
  userId: Types.ObjectId;
  addresses: Types.DocumentArray<IAddressItem>;
}

export type AddressItemLean = IAddressItem & {
  _id: Types.ObjectId;
};

export interface IAddressLean {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  addresses: AddressItemLean[];
}

export type AddressDocument = HydratedDocument<IAddress>;

export interface AddressBody {
  addressLabel: AddressLabel;
  houseName: string;
  houseNumber?: number | undefined;
  street?: string | undefined;
  post: string;
  district: KeralaDistrict;
  state: string;
  pincode: number;
  phone: string;
  altPhone: string;
}

export interface SelectAddressBody {
  addressId: string;
}
