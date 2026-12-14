export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PasswordChecks = {
  length: boolean;
  number: boolean;
  letter: boolean;
};

export function checkPassword(password: string): PasswordChecks {
  return {
    length: password.length >= 8,
    number: /\d/.test(password),
    letter: /[A-Za-z]/.test(password),
  };
}

export function isPasswordValid(password: string): boolean {
  const c = checkPassword(password);
  return c.length && c.number && c.letter;
}
