import type { QueryFilter } from 'mongoose';
import User from '../../users modules/user/user.model.js';
import type { IUser } from '../../users modules/user/user.types.js';
import type { CustomerWithWallet } from './customer.types.js';

export const customerRepository = {
  async findWithWalletPaginated(
    matchStage: QueryFilter<IUser>,
    skip: number,
    limit: number,
  ): Promise<CustomerWithWallet[]> {
    return User.aggregate<CustomerWithWallet>([
      { $match: matchStage },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: 'wallets',
          localField: '_id',
          foreignField: 'user',
          as: 'wallet',
        },
      },
      {
        $addFields: {
          walletBalance: {
            $ifNull: [{ $arrayElemAt: ['$wallet.balance', 0] }, 0],
          },
        },
      },
      {
        $project: {
          wallet: 0,
        },
      },
    ]);
  },

  async count(matchStage: QueryFilter<IUser>): Promise<number> {
    return User.countDocuments(matchStage);
  },

  async setBlockedStatus(userId: string, isBlocked: boolean): Promise<void> {
    await User.updateOne({ _id: userId }, { $set: { isBlocked } });
  },
};
