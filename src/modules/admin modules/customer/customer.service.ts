import type { Request, Response } from 'express';
import type { QueryFilter } from 'mongoose';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiResponse } from '../../../shared/utils/apiResponse.js';
import type { IUser } from '../../users modules/user/user.types.js';
import { customerRepository } from './customer.repository.js';
import type { CustomerBlockBody, CustomerListQuery } from './customer.types.js';

export const loadCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const query = req.query as CustomerListQuery;
    const search = typeof query.search === 'string' ? query.search : '';
    const page = Number.parseInt(query.page ?? '', 10) || 1;
    const limit = 10;

    const matchStage: QueryFilter<IUser> = {
      isAdmin: false,
      $or: [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ],
    };

    const [userData, count] = await Promise.all([
      customerRepository.findWithWalletPaginated(matchStage, (page - 1) * limit, limit),
      customerRepository.count(matchStage),
    ]);

    const totalPages = Math.ceil(count / limit);

    sendApiResponse(res, 'customer', {
      data: userData,
      totalPages,
      currentPage: page,
      search,
    });
  } catch (error) {
    console.error(error);
    sendApiResponse(res, 'admin-error', undefined, HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const customerBlock = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.body as Partial<CustomerBlockBody>;

    if (!userId) {
      res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: 'User ID required' });
      return;
    }

    await customerRepository.setBlockedStatus(userId, true);
    res.json({ success: true });
  } catch (error) {
    console.error('Block user error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const customerUnblock = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.body as Partial<CustomerBlockBody>;

    if (!userId) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'User ID required' });
      return;
    }

    await customerRepository.setBlockedStatus(userId, false);
    res.json({ success: true });
  } catch (error) {
    console.error('Unblock user error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};
