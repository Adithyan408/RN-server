import type { Request, Response } from 'express';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { calculateBestOfferPrice } from '../../../shared/utils/offer.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import type { AddressBody } from '../address/address.types.js';
import { categoryRepository } from '../categories/category.repository.js';
import type { ProductLean } from '../products/product.types.js';
import { checkoutRepository } from './checkout.repository.js';
import type {
  CheckoutCartItem,
  SaveAddressBody,
  SelectAddressBody,
  UpdateCheckoutQtyBody,
} from './checkout.types.js';

const calculateCheckoutItemPricing = async (
  product: ProductLean,
): Promise<
  | { unavailable: true }
  | { unavailable: false; offerPrice: number | null; bestDiscount: number; finalPrice: number }
> => {
  const now = new Date();
  const categoryDoc = await categoryRepository.findByName(product.category);

  if (
    product.isListed === false ||
    categoryDoc?.isListed === false ||
    product.stock <= 0
  ) {
    return { unavailable: true };
  }

  const { bestDiscount, offerPrice, finalPrice } = calculateBestOfferPrice(
    product.regularPrice,
    product.offer,
    categoryDoc?.offer,
    now,
  );

  return {
    unavailable: false,
    offerPrice,
    bestDiscount,
    finalPrice,
  };
};

export const getCheckout = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const userData = await checkoutRepository.findUserByIdLean(userId);
    const cartData = await checkoutRepository.findPopulatedCartLean(userId);

    const cart: CheckoutCartItem[] = cartData
      ? (
          await Promise.all(
            cartData.items.map(async (item) => {
              const p = item.productId;
              if (!p) return null;
              const pricing = await calculateCheckoutItemPricing(p);

              if (pricing.unavailable) return null;

              return {
                _id: p._id,
                name: p.productName,
                image: p.productImage?.[0],
                quantity: item.quantity,
                price: pricing.finalPrice,
                regularPrice: p.regularPrice,
                offerPrice: pricing.offerPrice,
                stock: p.stock,
              };
            }),
          )
        ).filter((item): item is CheckoutCartItem => item !== null)
      : [];

    const addressDoc = await checkoutRepository.findAddressDocLean(userId);
    const addresses = addressDoc?.addresses ?? [];

    let selectedAddress = null;

    if (addresses.length > 0) {
      if (req.session.selectedAddressId) {
        selectedAddress =
          addresses.find((a) => a._id.toString() === req.session.selectedAddressId) ?? null;
      }
      if (!selectedAddress) {
        selectedAddress =
          addresses.find((a) => a.addressLabel === 'Home') ?? addresses[0] ?? null;
      }
    }

    if (cart.length < 1) {
      sendApiRedirect(req, res, '/');
      return;
    }

    sendApiResponse(res, 'checkout', {
      user: userData,
      cart,
      addresses,
      selectedAddress,
    });
  } catch (error) {
    console.log('Checkout Load Error:', error);
    sendApiRedirect(req, res, '/notfound', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const setSelectedAddress = (req: Request, res: Response): void => {
  try {
    const { addressId } = req.body as Partial<SelectAddressBody>;
    req.session.selectedAddressId = addressId ?? null;

    res.json({
      success: true,
      message: 'Address selected',
    });
  } catch (error) {
    console.log('Set address error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const addNewAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false });
      return;
    }

    const addressData = req.body as AddressBody;
    let addressDoc = await checkoutRepository.findAddressDoc(userId);

    if (!addressDoc) {
      addressDoc = await checkoutRepository.createAddressDoc(userId, [addressData]);
    } else {
      addressDoc.addresses.push(addressData);
      await addressDoc.save();
    }

    const added = addressDoc.addresses.at(-1);
    if (added) {
      req.session.selectedAddressId = added._id.toString();
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Add address error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const saveAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false });
      return;
    }

    const {
      addressId,
      addressLabel,
      houseName,
      houseNumber,
      street,
      post,
      district,
      state,
      pincode,
      phone,
      altPhone,
    } = req.body as SaveAddressBody;

    const payload: AddressBody = {
      addressLabel,
      houseName,
      houseNumber,
      street,
      post,
      district,
      state,
      pincode,
      phone,
      altPhone,
    };

    const addressDoc = await checkoutRepository.findAddressDoc(userId);

    if (!addressDoc) {
      await checkoutRepository.createAddressDoc(userId, [payload]);
    } else if (addressId) {
      const addr = addressDoc.addresses.id(addressId);
      if (!addr) {
        res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Address not found' });
        return;
      }
      addr.set(payload);
      await addressDoc.save();
    } else {
      addressDoc.addresses.push(payload);
      await addressDoc.save();
    }

    res.json({ success: true });
  } catch (err) {
    console.log('Save address error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};

export const updateCheckoutQuantity = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    if (!userId) {
      res.json({ success: false });
      return;
    }

    const { productId, quantity } = req.body as Partial<UpdateCheckoutQtyBody>;
    if (!productId || !quantity || quantity < 1) {
      res.json({ success: false });
      return;
    }

    await checkoutRepository.updateCartItemQuantity(userId, productId, quantity);
    res.json({ success: true });
  } catch (error) {
    console.log('Update checkout qty error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};
