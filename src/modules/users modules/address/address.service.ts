import type { Request, Response } from 'express';
import { HttpStatus } from '../../../shared/constants/httpStatus.js';
import { sendApiRedirect, sendApiResponse } from '../../../shared/utils/apiResponse.js';
import { getParam } from '../../../shared/utils/request.js';
import { extractSessionUserId } from '../../../shared/utils/session.js';
import { userRepository } from '../user/user.repository.js';
import { addressRepository } from './address.repository.js';
import type { AddressBody, SelectAddressBody } from './address.types.js';

export const loadAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      req.session.status = 'error';
      req.session.message = 'No user logged in';
      sendApiRedirect(req, res, '/login', HttpStatus.UNAUTHORIZED);
      return;
    }

    const userData = await userRepository.findByIdLean(userId);
    const addressDoc = await addressRepository.findByUserIdLean(userId);
    const addresses = addressDoc ? addressDoc.addresses : [];

    sendApiResponse(res, 'address', {
      addresses,
      user: userData,
      editAddress: null,
    });
  } catch (error) {
    console.error('Load address error:', error);

    req.session.status = 'error';
    req.session.message = 'Server error while loading addresses';

    sendApiRedirect(req, res, '/account', HttpStatus.INTERNAL_SERVER_ERROR);
  }
};

export const postAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({
        success: false,
        message: 'No user logged in',
      });
      return;
    }

    const body = req.body as AddressBody;
    let existing = await addressRepository.findByUserId(userId);

    if (!existing) {
      existing = await addressRepository.createForUser(userId, []);
    }

    existing.addresses.push({
      addressLabel: body.addressLabel,
      houseName: body.houseName,
      houseNumber: body.houseNumber,
      street: body.street,
      post: body.post,
      district: body.district,
      state: body.state,
      pincode: body.pincode,
      phone: body.phone,
      altPhone: body.altPhone,
    });

    await existing.save();

    res.status(HttpStatus.OK).json({
      success: true,
      message: 'Address added successfully!',
      data: existing,
    });
  } catch (error) {
    console.error('Add address error:', error);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Something went wrong',
    });
  }
};

export const geteditAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const addressId = getParam(req.params.id);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Not logged in' });
      return;
    }

    const addressDoc = await addressRepository.findByUserId(userId);

    if (!addressDoc) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'No addresses found' });
      return;
    }

    const singleAddress = addressDoc.addresses.find(
      (addr) => addr._id?.toString() === addressId,
    );

    if (!singleAddress) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'Address not found' });
      return;
    }

    res.json({
      success: true,
      address: singleAddress,
    });
  } catch (err) {
    console.error('Get single address error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Server error',
    });
  }
};

export const updateEditAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const addressId = getParam(req.params.id);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Not logged in' });
      return;
    }

    const body = req.body as AddressBody;
    const addressDoc = await addressRepository.findByUserId(userId);

    if (!addressDoc) {
      res.status(HttpStatus.NOT_FOUND).json({ success: false, message: 'No address found' });
      return;
    }

    const existingAddr = addressId ? addressDoc.addresses.id(addressId) : null;

    if (!existingAddr) {
      res.json({ success: false, message: 'Address not found' });
      return;
    }

    existingAddr.set({
      addressLabel: body.addressLabel,
      houseName: body.houseName,
      houseNumber: body.houseNumber,
      street: body.street,
      post: body.post,
      district: body.district,
      state: body.state,
      pincode: body.pincode,
      phone: body.phone,
      altPhone: body.altPhone,
    });

    await addressDoc.save();

    res.json({
      success: true,
      message: 'Address updated successfully',
    });
  } catch (err) {
    console.error('Update address error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Server error',
    });
  }
};

export const addressDelete = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = extractSessionUserId(req.session.user);
    const addressId = getParam(req.params.id);

    if (!userId) {
      res.status(HttpStatus.UNAUTHORIZED).json({ success: false, message: 'Not logged in' });
      return;
    }

    const addressDoc = await addressRepository.findByUserId(userId);

    if (!addressDoc) {
      res
        .status(HttpStatus.NOT_FOUND)
        .json({ success: false, message: 'Address record not found' });
      return;
    }

    const targetAddr = addressId ? addressDoc.addresses.id(addressId) : null;

    if (!targetAddr) {
      res.json({ success: false, message: 'Address not found' });
      return;
    }

    targetAddr.deleteOne();
    await addressDoc.save();

    res.json({
      success: true,
      message: 'Address removed successfully',
    });
  } catch (err) {
    console.error('Delete address error:', err);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: 'Server error while deleting address',
    });
  }
};

export const saveSelectedAddress = async (req: Request, res: Response): Promise<void> => {
  try {
    const { addressId } = req.body as Partial<SelectAddressBody>;
    req.session.selectedAddressId = addressId ?? null;
    res.json({ success: true });
  } catch {
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ success: false });
  }
};
