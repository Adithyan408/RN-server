import type { Request, Response } from 'express';
import {
  cancelFullOrder,
  cancelOrderItem,
  downloadInvoice,
  getListOrders,
  getOrderDetailsPage,
  returnOrderItem,
} from './order.service.js';

export const loadOrderDetails = async (req: Request, res: Response): Promise<void> => {
  await getOrderDetailsPage(req, res);
};

export const cancelOrder = async (req: Request, res: Response): Promise<void> => {
  await cancelOrderItem(req, res);
};

export const returnOrder = async (req: Request, res: Response): Promise<void> => {
  await returnOrderItem(req, res);
};

export const invoicedownload = async (req: Request, res: Response): Promise<void> => {
  await downloadInvoice(req, res);
};

export const listOrders = async (req: Request, res: Response): Promise<void> => {
  await getListOrders(req, res);
};

export const fullOrderCancel = async (req: Request, res: Response): Promise<void> => {
  await cancelFullOrder(req, res);
};
