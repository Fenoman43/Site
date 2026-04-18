import { config } from './config';

type TurnstileResult = {
  ok: boolean;
  message?: string;
  errorCodes?: string[];
};

type TurnstileResponse = {
  success: boolean;
  'error-codes'?: string[];
};

export const verifyTurnstileToken = async (token: string, remoteIp?: string): Promise<TurnstileResult> => {
  if (!config.turnstile.secretKey) {
    return process.env.NODE_ENV === 'production'
      ? { ok: false, message: 'Captcha service is not configured.' }
      : { ok: true };
  }

  if (!token) {
    return { ok: false, message: 'Captcha token is required.' };
  }

  const body = new URLSearchParams({
    secret: config.turnstile.secretKey,
    response: token,
  });
  if (remoteIp) {
    body.set('remoteip', remoteIp);
  }

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!response.ok) {
      return { ok: false, message: 'Captcha verification failed.' };
    }
    const payload = (await response.json()) as TurnstileResponse;
    if (!payload.success) {
      const errorCodes = Array.isArray(payload['error-codes']) ? payload['error-codes'] : [];
      return {
        ok: false,
        message: errorCodes.length ? `Captcha verification failed: ${errorCodes.join(', ')}` : 'Captcha verification failed.',
        errorCodes,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'Captcha verification failed.' };
  }
};
