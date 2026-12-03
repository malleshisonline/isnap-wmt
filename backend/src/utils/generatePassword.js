import crypto from 'crypto';

// Ambiguous characters (0/O, 1/l/I) are left out so the password is easy to read in an email
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '@#$%&*!?';

const pick = (set) => set[crypto.randomInt(set.length)];

export const generatePassword = (length = 12) => {
  if (length < 8) throw new Error('Password length must be at least 8');

  const all = UPPER + LOWER + DIGITS + SYMBOLS;

  // Guarantee one character from each group, then fill the rest
  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < length) chars.push(pick(all));

  // Shuffle so the guaranteed characters aren't always at the start
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
};