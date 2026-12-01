import { AppError } from '../../shared/errors.js';

export const SESSION_COOKIE = 'session';

function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

// Descobre quem está logado a partir do cookie de sessão. Não bloqueia ninguém.
export function loadUser(authService) {
  return (req, _res, next) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    req.sessionToken = token;
    req.user = authService.userFromToken(token);
    next();
  };
}

// Bloqueia quem não fez login (401).
export function requireAuth(req, _res, next) {
  if (!req.user) return next(new AppError(401, 'Faça login para continuar'));
  next();
}

// Bloqueia quem não tem o perfil necessário (403).
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError(401, 'Faça login para continuar'));
    if (!roles.includes(req.user.role)) return next(new AppError(403, 'Você não tem permissão para esta ação'));
    next();
  };
}
