import type { Types } from 'mongoose';
import User from '../user/user.model.js';
import type { UserDocument } from '../user/user.types.js';

export const profileRepository = {
  async findUserById(userId: string | Types.ObjectId): Promise<UserDocument | null> {
    return User.findById(userId);
  },

  async findUserByEmail(email: string): Promise<UserDocument | null> {
    return User.findOne({ email });
  },

  async updatePasswordByEmail(email: string, password: string): Promise<number> {
    const result = await User.updateOne({ email }, { password });
    return result.modifiedCount;
  },

  async updateProfileFields(
    userId: string | Types.ObjectId,
    data: { name: string; phone?: string },
  ): Promise<UserDocument | null> {
    return User.findByIdAndUpdate(userId, data, {
      new: true,
      runValidators: true,
    });
  },

  async updateEmail(
    userId: string | Types.ObjectId,
    email: string,
  ): Promise<UserDocument | null> {
    return User.findByIdAndUpdate(userId, { email });
  },

  async updatePasswordById(
    userId: string | Types.ObjectId,
    password: string,
  ): Promise<UserDocument | null> {
    return User.findByIdAndUpdate(userId, { password });
  },
};
