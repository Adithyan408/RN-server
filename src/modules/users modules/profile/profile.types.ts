export interface ForgotPasswordQuery {
  error?: string;
}

export interface ResetPasswordQuery {
  email?: string;
}

export interface ForgotEmailBody {
  email: string;
}

export interface ForgotVerifyBody {
  otp: string;
}

export interface ResetPasswordBody {
  newPassword: string;
  confirmPassword: string;
}

export interface UpdateProfileBody {
  firstName: string;
  lastName?: string;
  phone?: string;
}

export interface EmailUpdateBody {
  email: string;
}

export interface VerifyEmailUpdateBody {
  otp: string;
}

export interface SetPasswordBody {
  email: string;
}

export interface VerifyPasswordBody {
  email: string;
  otp: string;
  password: string;
  confirmPassword: string;
}

export interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}
