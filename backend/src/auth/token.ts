import { createHash, randomBytes } from 'node:crypto';

export const newToken = () => randomBytes(32).toString('base64url');

/** Tokens are long and random, so a fast hash is enough to store them. */
export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
