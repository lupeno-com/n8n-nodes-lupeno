import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** `whsec_` and 32 random bytes: the endpoint's signing secret, shown once. */
export const newWebhookSecret = (): string => `whsec_${randomBytes(32).toString('base64url')}`;

/** What lists show of a secret: `whsec_AbCd`. */
export const webhookSecretPrefix = (secret: string): string => secret.slice(0, 'whsec_'.length + 4);

/**
 * `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">` (M5 C) — Stripe's
 * shape, so every receiver's verifier knows it. Signed per attempt: the
 * receiver's five-minute tolerance is about the attempt, not the event.
 */
export const signWebhook = (secret: string, unixSeconds: number, body: string): string => {
  const mac = createHmac('sha256', secret).update(`${unixSeconds}.${body}`, 'utf8').digest('hex');

  return `t=${unixSeconds},v1=${mac}`;
};

/** The receiver's check, as the guide's snippet does it — used by the tests to prove the shape. */
export const verifyWebhookSignature = (
  secret: string,
  header: string,
  body: string,
  nowSeconds: number,
  toleranceSeconds = 300,
): boolean => {
  const parts = Object.fromEntries(
    header.split(',').map((part) => {
      const [key = '', ...rest] = part.trim().split('=');

      return [key, rest.join('=')];
    }),
  );
  const t = Number(parts.t);

  if (!Number.isInteger(t) || Math.abs(nowSeconds - t) > toleranceSeconds) return false;

  const expected = createHmac('sha256', secret).update(`${t}.${body}`, 'utf8').digest();
  const given = Buffer.from(parts.v1 ?? '', 'hex');

  return expected.length === given.length && timingSafeEqual(expected, given);
};
