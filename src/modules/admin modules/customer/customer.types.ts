import type { UserLean } from '../../users modules/user/user.types.js';

export interface CustomerListQuery {
  search?: string;
  page?: string;
}

export interface CustomerWithWallet extends UserLean {
  walletBalance: number;
}

export interface CustomerBlockBody {
  userId: string;
}
