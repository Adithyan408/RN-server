import express from 'express';
import { userAuth } from '../../../middlewares/auth.js';
import {
  addAddress,
  deleteAddress,
  getAddress,
  getSingleAddress,
  selectedAddressSave,
  updateAddress,
} from './address.controller.js';

export const router = express.Router();

router.get('/address', userAuth, getAddress);
router.post('/address', userAuth, addAddress);
router.get('/address/:id', userAuth, getSingleAddress);
router.put('/address/:id', userAuth, updateAddress);
router.delete('/address/:id', userAuth, deleteAddress);
router.post('/address/select', userAuth, selectedAddressSave);

router.post('/account/add-address', addAddress);
router.get('/account/address/:id', userAuth, getSingleAddress);
router.put('/account/address/update/:id', userAuth, updateAddress);
router.get('/account/address/delete/:id', userAuth, deleteAddress);

export default router;
