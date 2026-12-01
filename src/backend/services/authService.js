import crypto from 'node:crypto';
import { AppError } from '../../shared/errors.js';
import { LIMITS } from '../../shared/constants.js';
import { validateText, validateEmail, validatePassword } from '../../shared/validation.js';

const SESSION_DAYS = 7;
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const publicUser = (row) => ({ id: row.id, name: row.name, email: row.email, role: row.role });

// Senhas são guardadas com hash scrypt e um sal aleatório. Nunca em texto puro (RNF02).
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [saltHex, keyHex] = stored.split(':');
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

export function createAuthService(db) {
  // Hash falso: usado quando o e-mail não existe, para o tempo de resposta não revelar isso.
  const dummyHash = hashPassword('senha-falsa-123');

  return {
    // Cadastro comum sempre cria Solicitante, mesmo que o pedido envie outro perfil (RN13).
    register(input) {
      const data = input ?? {};
      const name = validateText(data.name, 'O nome', LIMITS.name);
      const email = validateEmail(data.email);
      const password = validatePassword(data.password);

      if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
        throw new AppError(409, 'E-mail já cadastrado');
      }
      try {
        const info = db
          .prepare('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(name, email, hashPassword(password), 'solicitante', new Date().toISOString());
        return { id: Number(info.lastInsertRowid), name, email, role: 'solicitante' };
      } catch (err) {
        if (/UNIQUE constraint failed/.test(err.message)) throw new AppError(409, 'E-mail já cadastrado');
        throw err;
      }
    },

    login(input) {
      const data = input ?? {};
      const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
      const password = typeof data.password === 'string' ? data.password : '';
      if (!email || !password) throw new AppError(400, 'Informe e-mail e senha');

      const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      const passwordOk = verifyPassword(password, row ? row.password_hash : dummyHash);
      if (!row || !passwordOk) throw new AppError(401, 'E-mail ou senha inválidos');

      const token = crypto.randomBytes(32).toString('hex');
      const maxAgeMs = SESSION_DAYS * 24 * 60 * 60 * 1000;
      db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
        sha256(token),
        row.id,
        new Date(Date.now() + maxAgeMs).toISOString(),
      );
      return { token, user: publicUser(row), maxAgeMs };
    },

    logout(token) {
      if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    },

    // Só o hash do token fica no banco; quem rouba o banco não consegue usar as sessões.
    userFromToken(token) {
      if (!token) return null;
      const row = db
        .prepare(
          `SELECT u.id, u.name, u.email, u.role, s.expires_at
           FROM sessions s JOIN users u ON u.id = s.user_id
           WHERE s.token_hash = ?`,
        )
        .get(sha256(token));
      if (!row) return null;
      if (new Date(row.expires_at) < new Date()) {
        db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
        return null;
      }
      return publicUser(row);
    },
  };
}
