import { describe, it, expect } from 'vitest';
import { createUserService } from '../../src/backend/services/userService.js';
import { makeStubDb, runsWith, thrown } from './helpers/stubDb.js';

describe('userService.list (RF04)', () => {
  it('devolve a lista de usuários sem pedir senha nem hash ao banco', () => {
    const lista = [{ id: 1, name: 'Ana', email: 'a@x.com', role: 'solicitante', createdAt: 'x' }];
    const db = makeStubDb({ all: () => lista });
    expect(createUserService(db).list()).toEqual(lista);
    const [sql] = db.prepare.mock.calls[0];
    expect(sql).not.toContain('password');
  });
});

describe('userService.changeRole (RF04, RN13)', () => {
  const dbComUsuario = () =>
    makeStubDb({
      get: (sql) => {
        if (sql.includes('SELECT id FROM users')) return { id: 3 };
        if (sql.includes('SELECT id, name, email, role')) return { id: 3, name: 'Bia', email: 'b@x.com', role: 'tecnico' };
        return undefined;
      },
    });

  it.each(['solicitante', 'tecnico', 'administrador'])('aceita o perfil %s', (perfil) => {
    const db = dbComUsuario();
    createUserService(db).changeRole('3', perfil);
    expect(runsWith(db, 'UPDATE users SET role')[0][1]).toEqual([perfil, 3]);
  });

  it('devolve o usuário atualizado', () => {
    expect(createUserService(dbComUsuario()).changeRole(3, 'tecnico')).toEqual({
      id: 3,
      name: 'Bia',
      email: 'b@x.com',
      role: 'tecnico',
    });
  });

  it.each(['gerente', '', undefined, null, 'Administrador'])('recusa perfil inexistente %j (400)', (perfil) => {
    const db = dbComUsuario();
    expect(thrown(() => createUserService(db).changeRole(3, perfil)).status).toBe(400);
    expect(db.run).not.toHaveBeenCalled();
  });

  it.each(['abc', 0, -2, '1.5'])('recusa identificador inválido %j (400)', (id) => {
    expect(thrown(() => createUserService(dbComUsuario()).changeRole(id, 'tecnico')).status).toBe(400);
  });

  it('usuário que não existe: 404 e nada é gravado', () => {
    const db = makeStubDb({ get: () => undefined });
    const err = thrown(() => createUserService(db).changeRole(99, 'tecnico'));
    expect(err.status).toBe(404);
    expect(db.run).not.toHaveBeenCalled();
  });
});
