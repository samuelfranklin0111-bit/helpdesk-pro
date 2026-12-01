import { AppError } from '../../shared/errors.js';
import { ROLES } from '../../shared/constants.js';
import { parseId, validateOneOf } from '../../shared/validation.js';

export function createUserService(db) {
  return {
    // A lista nunca inclui senha nem hash.
    list() {
      return db.prepare('SELECT id, name, email, role, created_at AS createdAt FROM users ORDER BY id').all();
    },

    changeRole(idValue, roleValue) {
      const id = parseId(idValue);
      const role = validateOneOf(roleValue, ROLES, 'Perfil inválido. Use solicitante, tecnico ou administrador');
      const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
      if (!user) throw new AppError(404, 'Usuário não encontrado');
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
      return db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(id);
    },
  };
}
