const EMAIL_REGEX =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (email: string): boolean => {
  const v = (email ?? '').trim();
  return EMAIL_REGEX.test(v);
};