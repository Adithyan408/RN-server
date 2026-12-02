import type { NextFunction, Request, Response } from 'express';
import type { BreadcrumbItem } from '../shared/interfaces/express.js';

export const generateBreadcrumbs = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const pathArray = req.path.split('/').filter((segment) => Boolean(segment));

  const breadcrumbs: BreadcrumbItem[] = [];

  if (pathArray[0] === 'admin') {
    breadcrumbs.push({ name: '', url: '/admin' });
  } else {
    breadcrumbs.push({ name: 'Home', url: '/' });
  }

  pathArray.forEach((segment, index) => {
    const url = '/' + pathArray.slice(0, index + 1).join('/');
    breadcrumbs.push({
      name: segment.charAt(0).toUpperCase() + segment.slice(1),
      url,
    });
  });

  res.locals.breadcrumbs = breadcrumbs;
  next();
};
