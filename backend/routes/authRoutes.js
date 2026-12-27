import express from 'express';
import {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  changePassword,
  forgotPassword,
  resetPassword,
  sendGuestCheckoutOtp,
  verifyGuestCheckoutOtp,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRegister, validateLogin } from '../middleware/validateAuth.js';

const router = express.Router();

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/refresh', refreshToken);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/guest-otp', sendGuestCheckoutOtp);
router.post('/verify-guest-otp', verifyGuestCheckoutOtp);
router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);
router.post('/change-password', protect, changePassword);

export default router;
