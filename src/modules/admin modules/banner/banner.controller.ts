import type { Request, Response } from 'express';
import {
  bannerDelete,
  loadBanner,
  loadBannerAdd,
  loadEditBanner,
  postBannerAdd,
  postEditBanner,
} from './banner.service.js';

export const getBanner = async (req: Request, res: Response): Promise<void> => {
  await loadBanner(req, res);
};

export const getBannerAdd = async (req: Request, res: Response): Promise<void> => {
  await loadBannerAdd(req, res);
};

export const bannerAdd = async (req: Request, res: Response): Promise<void> => {
  await postBannerAdd(req, res);
};

export const geteditBanner = async (req: Request, res: Response): Promise<void> => {
  await loadEditBanner(req, res);
};

export const editBanner = async (req: Request, res: Response): Promise<void> => {
  await postEditBanner(req, res);
};

export const deleteBanner = async (req: Request, res: Response): Promise<void> => {
  await bannerDelete(req, res);
};
