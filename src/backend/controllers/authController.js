import { SESSION_COOKIE } from '../middleware/auth.js';

export function createAuthController(authService) {
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };

  return {
    register(req, res) {
      const user = authService.register(req.body);
      res.status(201).json({ user });
    },

    login(req, res) {
      const { token, user, maxAgeMs } = authService.login(req.body);
      res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: maxAgeMs });
      res.json({ user });
    },

    logout(req, res) {
      authService.logout(req.sessionToken);
      res.clearCookie(SESSION_COOKIE, cookieOptions);
      res.json({ ok: true });
    },

    me(req, res) {
      res.json({ user: req.user });
    },
  };
}
