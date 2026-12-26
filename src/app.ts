import './config/env.js';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import session from 'express-session';
import passport from './config/passport.js';
import { createSessionStore, isRedisReady } from './config/redis.js';
import { getSessionCookieOptions } from './config/session.js';
import { generateBreadcrumbs } from './middlewares/breadCrumb.js';
import cartCountMiddleware from './middlewares/cartCounter.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import userSessionMiddleware from './middlewares/userSession.js';
import adminRoutes from './modules/admin modules/admin/admin.routes.js';
import adminBannerRoutes from './modules/admin modules/banner/banner.routes.js';
import adminBlogRoutes from './modules/admin modules/blog/blog.routes.js';
import adminCategoryRoutes from './modules/admin modules/category/category.routes.js';
import adminCouponRoutes from './modules/admin modules/coupon/coupon.routes.js';
import adminCustomerRoutes from './modules/admin modules/customer/customer.routes.js';
import adminOrderRoutes from './modules/admin modules/order/order.routes.js';
import adminProductRoutes from './modules/admin modules/product/product.routes.js';
import addressRoutes from './modules/users modules/address/address.routes.js';
import blogRoutes from './modules/users modules/blog/blog.routes.js';
import cartRoutes from './modules/users modules/cart/cart.routes.js';
import categoryRoutes from './modules/users modules/categories/category.routes.js';
import checkoutRoutes from './modules/users modules/checkout/checkout.routes.js';
import orderRoutes from './modules/users modules/orders/order.routes.js';
import paymentRoutes from './modules/users modules/payment/payment.routes.js';
import productRoutes from './modules/users modules/products/product.routes.js';
import profileRoutes from './modules/users modules/profile/profile.routes.js';
import userRoutes from './modules/users modules/user/user.routes.js';
import walletRoutes from './modules/users modules/wallet/wallet.routes.js';
import wishlistRoutes from './modules/users modules/wishlist/wishlist.routes.js';

const app = express();

// Trust first reverse proxy (Render/Nginx) so secure session cookies work behind TLS termination.
app.set('trust proxy', 1);

app.use(compression());
app.use(
  cors({
    origin:
      process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== '*'
        ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
        : true,
    credentials: true,
    maxAge: 86_400,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'ReadNest API is running',
    status: 'ok',
    redis: isRedisReady() ? 'connected' : 'disconnected',
    environment: process.env.NODE_ENV ?? 'development',
    timestamp: new Date().toISOString(),
  });
});

const userSessionMaxAge = Number(process.env.SESSION_MAX_AGE) || 24 * 60 * 60 * 1000;
const adminSessionMaxAge = Number(process.env.ADMIN_SESSION_MAX_AGE) || 24 * 60 * 60 * 1000;

const userSession = session({
  name: 'user.sid',
  secret: process.env.SESSION_SECRET || 'readnest-user-session-secret',
  store: createSessionStore('readnest:sess:user:'),
  resave: false,
  saveUninitialized: false,
  cookie: getSessionCookieOptions(userSessionMaxAge),
});

const adminSession = session({
  name: 'admin.sid',
  secret: process.env.ADMIN_SESSION_SECRET || 'readnest-admin-session-secret',
  store: createSessionStore('readnest:sess:admin:'),
  resave: false,
  saveUninitialized: false,
  cookie: getSessionCookieOptions(adminSessionMaxAge),
});

app.use(generateBreadcrumbs);

// Admin routes isolated with admin.sid session
const adminRouter = express.Router();
adminRouter.use(adminSession);
adminRouter.use(adminRoutes);
adminRouter.use(adminProductRoutes);
adminRouter.use(adminCategoryRoutes);
adminRouter.use(adminCustomerRoutes);
adminRouter.use(adminOrderRoutes);
adminRouter.use(adminCouponRoutes);
adminRouter.use(adminBannerRoutes);
adminRouter.use(adminBlogRoutes);
app.use('/admin', adminRouter);

// User routes isolated with user.sid session, Passport, user hydration, and cart count
const userRouter = express.Router();
userRouter.use(userSession);
userRouter.use(passport.initialize());
userRouter.use(passport.session());
userRouter.use(userSessionMiddleware);
userRouter.use(cartCountMiddleware);
userRouter.use(userRoutes);
userRouter.use(profileRoutes);
userRouter.use(addressRoutes);
userRouter.use(productRoutes);
userRouter.use(categoryRoutes);
userRouter.use(cartRoutes);
userRouter.use(wishlistRoutes);
userRouter.use(checkoutRoutes);
userRouter.use(paymentRoutes);
userRouter.use(orderRoutes);
userRouter.use(walletRoutes);
userRouter.use(blogRoutes);
app.use(userRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
