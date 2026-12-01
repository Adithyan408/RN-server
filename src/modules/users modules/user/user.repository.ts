import type { Types, UpdateQuery } from 'mongoose';
import User from './user.model.js';
import type { CreateUserInput, IUser, UserDocument, UserLean } from './user.types.js';

export const userRepository = {
  async findById(id: string | Types.ObjectId): Promise<UserDocument | null> {
    return User.findById(id);
  },

  async findByIdLean(id: string | Types.ObjectId): Promise<UserLean | null> {
    return User.findById(id).lean<UserLean>().exec();
  },

  async findByEmail(email: string): Promise<UserDocument | null> {
    return User.findOne({ email: email.toLowerCase() });
  },

  async findNonAdminByEmail(email: string): Promise<UserDocument | null> {
    return User.findOne({ isAdmin: false, email });
  },

  async findByReferralCode(referralCode: string): Promise<UserDocument | null> {
    return User.findOne({ referralCode });
  },

  async findByGoogleId(googleId: string): Promise<UserDocument | null> {
    return User.findOne({ googleId });
  },

  async create(data: CreateUserInput): Promise<UserDocument> {
    return User.create(data);
  },

  async updateById(
    id: string | Types.ObjectId,
    update: UpdateQuery<IUser>,
  ): Promise<UserDocument | null> {
    return User.findByIdAndUpdate(id, update, { new: true });
  },
};
