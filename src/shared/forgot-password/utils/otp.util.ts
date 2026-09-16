export const sanitizeOtp = (raw: string): string => {
  return (raw ?? '').replace(/\D/g, '').slice(0, 6);
};

export const isOtpComplete = (otp: string): boolean => {
  return sanitizeOtp(otp).length === 6;
};