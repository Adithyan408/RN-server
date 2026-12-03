import type { Request, Response } from 'express';
import { customerBlock, customerUnblock, loadCustomer } from './customer.service.js';

export const customerInfo = async (req: Request, res: Response): Promise<void> => {
  await loadCustomer(req, res);
};

export const blockCustomers = async (req: Request, res: Response): Promise<void> => {
  await customerBlock(req, res);
};

export const unblockCustomers = async (req: Request, res: Response): Promise<void> => {
  await customerUnblock(req, res);
};
