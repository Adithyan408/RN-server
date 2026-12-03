import type { Request, Response } from 'express';
import {
  approveReturn,
  loadOrders,
  orderDetails,
  rejectReturn,
  updateItemStatus,
  updateOrderStatus,
} from './order.service.js';

export const getOrderList = async (req: Request, res: Response): Promise<void> => {
  await loadOrders(req, res);
};

export const postOrderUpdate = async (req: Request, res: Response): Promise<void> => {
  await updateOrderStatus(req, res);
};

export const updateSingleItemStatus = async (req: Request, res: Response): Promise<void> => {
  await updateItemStatus(req, res);
};

export const loadOrderDetails = async (req: Request, res: Response): Promise<void> => {
  await orderDetails(req, res);
};

export const returnApprove = async (req: Request, res: Response): Promise<void> => {
  await approveReturn(req, res);
};

export const returnReject = async (req: Request, res: Response): Promise<void> => {
  await rejectReturn(req, res);
};
