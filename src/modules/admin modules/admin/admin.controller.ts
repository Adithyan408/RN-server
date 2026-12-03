import type { Request, Response } from 'express';
import {
  downloadSalesExcel,
  getDashboard,
  getLogin,
  pageError,
  postLogin,
  postLogout,
  salesReport,
} from './admin.service.js';

export const loadPageError = async (req: Request, res: Response): Promise<void> => {
  await pageError(req, res);
};

export const loadLogin = async (req: Request, res: Response): Promise<void> => {
  await getLogin(req, res);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  await postLogin(req, res);
};

export const loadDashboard = async (req: Request, res: Response): Promise<void> => {
  await getDashboard(req, res);
};

export const logout = (req: Request, res: Response): void => {
  postLogout(req, res);
};

export const downloadSalesReport = async (req: Request, res: Response): Promise<void> => {
  await salesReport(req, res);
};

export const downloadExcel = async (req: Request, res: Response): Promise<void> => {
  await downloadSalesExcel(req, res);
};
