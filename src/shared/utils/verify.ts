import '../../config/env.js';
import bcrypt from 'bcrypt';
import nodemailer from 'nodemailer';

export const securePassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, 10);
};

export const generateOtp = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const sendVerificationEmail = async (
  name: string,
  email: string,
  otp: string,
): Promise<boolean> => {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: {
        user: process.env.NODEMAILER_EMAIL,
        pass: process.env.NODEMAILER_PASSWORD,
      },
    });

    const info = await transporter.sendMail({
      from: process.env.NODEMAILER_EMAIL,
      to: email,
      subject: 'Verify your ReadNest account',
      text: `Hello ${name}, your OTP is ${otp}`,
      html: `<p>Hello <strong>${name}</strong>, your OTP is <b>${otp}</b>.</p>`,
    });

    return info.accepted.length > 0;
  } catch (error) {
    console.error('Error sending verification email:', error);
    return false;
  }
};
