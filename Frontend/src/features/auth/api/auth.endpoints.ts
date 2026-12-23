export const authEndpoints = {
  login: "/auth/login",
  mfaVerify: "/auth/mfa/verify",
  mfaResend: "/auth/mfa/resend",
  refresh: "/auth/refresh",
  profile: "/auth/profile",
  logout: "/auth/logout",
  logoutAll: "/auth/logout-all",
  selectContext: "/auth/select-context",
  changePassword: "/auth/change-password",
  forgotPassword: "/auth/forgot-password",
  resetPassword: "/auth/reset-password",
  activate: "/auth/activate-account",
} as const;
