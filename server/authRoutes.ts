import { Router } from 'express';
import {
  authenticateUser,
  bruteForceProtection,
  changeOwnPassword,
  clearSessionCookie,
  createSessionToken,
  findUserByEmail,
  getRequestIp,
  requireUser,
  registerUser,
  setSessionCookie,
  syncUserLoginIp,
} from './auth';
import { createSecurityLog } from './dataService';
import { verifyTurnstileToken } from './turnstile';

export const authRouter = Router();
const loginCaptchaState = new Map<string, { requiredUntil: number }>();
const LOGIN_CAPTCHA_WINDOW_MS = 10 * 60 * 1000;

const getLoginCaptchaState = (ip: string) => {
  const now = Date.now();
  const state = loginCaptchaState.get(ip);
  if (!state) return null;
  if (state.requiredUntil <= now) {
    loginCaptchaState.delete(ip);
    return null;
  }
  return state;
};

authRouter.post('/register', bruteForceProtection, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const displayName = String(req.body?.displayName || '').trim();

    if (!email || !password || !displayName) {
      res.status(400).json({ error: 'Email, password and display name are required.' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }

    if (displayName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    // const registerCaptchaToken = String(req.body?.captchaToken || '');
    // const captchaResult = await verifyTurnstileToken(registerCaptchaToken, getRequestIp(req));
    // if (!captchaResult.ok) {
    //   res.status(400).json({ error: captchaResult.message || 'Captcha verification failed.', captchaRequired: true });
    //   return;
    // }

    if (findUserByEmail.get(email)) {
      res.status(409).json({ error: 'Email is already registered.' });
      return;
    }

    const user = await registerUser(email, password, displayName);
    syncUserLoginIp(user.uid, getRequestIp(req));
    const token = await createSessionToken(user);
    setSessionCookie(res, token);
    res.status(201).json({ user });
  } catch (error) {
    console.error('Registration failed:', error);
    res.status(500).json({ error: 'Registration failed.' });
  }
});

authRouter.post('/login', bruteForceProtection, async (req, res) => {
  try {
    const ip = getRequestIp(req);
    const email = String(req.body?.email || '').trim().toLowerCase();
    const captchaState = getLoginCaptchaState(ip);
    // if (captchaState) {
    //   const loginCaptchaToken = String(req.body?.captchaToken || '');
    //   const captchaResult = await verifyTurnstileToken(loginCaptchaToken, ip);
    //   if (!captchaResult.ok) {
    //     createSecurityLog({
    //       type: 'invalid_login',
    //       ip,
    //       details: `Blocked login attempt during captcha step for ${email || 'unknown email'}`,
    //       userAgent: req.headers['user-agent'],
    //     });
    //     res.status(400).json({
    //       error: captchaResult.message || 'Captcha verification failed.',
    //       captchaRequired: true,
    //       captchaRequiredUntil: captchaState.requiredUntil,
    //     });
    //     return;
    //   }
    // }

    const password = String(req.body?.password || '');
    const user = await authenticateUser(email, password);

    if (!user) {
      const requiredUntil = Date.now() + LOGIN_CAPTCHA_WINDOW_MS;
      loginCaptchaState.set(ip, { requiredUntil });
      createSecurityLog({
        type: 'invalid_login',
        ip,
        details: `Invalid login attempt for ${email || 'unknown email'}`,
        userAgent: req.headers['user-agent'],
      });
      res.status(401).json({
        error: 'Invalid email or password.',
        captchaRequired: true,
        captchaRequiredUntil: requiredUntil,
      });
      return;
    }

    loginCaptchaState.delete(ip);
    syncUserLoginIp(user.uid, getRequestIp(req));
    const token = await createSessionToken(user);
    setSessionCookie(res, token);
    res.json({ user });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Login failed.' });
  }
});

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get('/me', (req, res) => {
  res.json({ user: (req as typeof req & { user?: unknown }).user || null });
});

authRouter.post('/change-password', requireUser, async (req, res) => {
  const user = (req as typeof req & { user?: { uid: string } }).user;
  const currentPassword = String(req.body?.currentPassword || '');
  const nextPassword = String(req.body?.newPassword || '');

  if (!currentPassword || !nextPassword) {
    res.status(400).json({ error: 'Current password and new password are required.' });
    return;
  }

  if (nextPassword.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  const changed = await changeOwnPassword(user!.uid, currentPassword, nextPassword);
  if (!changed) {
    res.status(400).json({ error: 'Current password is invalid.' });
    return;
  }

  res.json({ ok: true });
});
