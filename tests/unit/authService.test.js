import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { createAuthService, hashPassword, verifyPassword } from '../../src/backend/services/authService.js';
import { makeStubDb, runsWith, thrown } from './helpers/stubDb.js';

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const SENHA = 'senha1234';
const HASH = hashPassword(SENHA); // calculado uma vez: o scrypt é lento de propósito
const linha = (over = {}) => ({ id: 1, name: 'Ana', email: 'ana@x.com', password_hash: HASH, role: 'solicitante', ...over });

describe('hashPassword e verifyPassword (RNF02)', () => {
  it('não guarda a senha em texto puro', () => {
    expect(HASH).not.toContain(SENHA);
    expect(HASH).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
  });

  it('a mesma senha gera hashes diferentes (sal aleatório)', () => {
    expect(hashPassword(SENHA)).not.toBe(HASH);
  });

  it('confere a senha correta', () => {
    expect(verifyPassword(SENHA, HASH)).toBe(true);
  });

  it('recusa a senha errada', () => {
    expect(verifyPassword('outra12345', HASH)).toBe(false);
  });
});

describe('authService.register (RF01, RN13, RN14)', () => {
  it('cria a conta com perfil Solicitante e guarda só o hash da senha', () => {
    const db = makeStubDb({ run: () => ({ changes: 1, lastInsertRowid: 42 }) });
    const user = createAuthService(db).register({ name: ' Ana ', email: 'ANA@x.com', password: SENHA });

    expect(user).toEqual({ id: 42, name: 'Ana', email: 'ana@x.com', role: 'solicitante' });
    const [[, params]] = runsWith(db, 'INSERT INTO users');
    expect(params[0]).toBe('Ana');
    expect(params[1]).toBe('ana@x.com');
    expect(params[2]).not.toBe(SENHA);
    expect(verifyPassword(SENHA, params[2])).toBe(true);
    expect(params[3]).toBe('solicitante');
  });

  it('ignora o perfil enviado no pedido: continua Solicitante', () => {
    const db = makeStubDb();
    const user = createAuthService(db).register({ name: 'Ana', email: 'a@x.com', password: SENHA, role: 'administrador' });
    expect(user.role).toBe('solicitante');
    expect(runsWith(db, 'INSERT INTO users')[0][1][3]).toBe('solicitante');
  });

  it('recusa e-mail que já existe (409) e não grava nada', () => {
    const db = makeStubDb({ get: (sql) => (sql.includes('SELECT 1 FROM users') ? { 1: 1 } : undefined) });
    const err = thrown(() => createAuthService(db).register({ name: 'Ana', email: 'ana@x.com', password: SENHA }));
    expect(err.status).toBe(409);
    expect(err.message).toBe('E-mail já cadastrado');
    expect(db.run).not.toHaveBeenCalled();
  });

  it('trata e-mail repetido detectado só na hora de gravar (duas pessoas ao mesmo tempo)', () => {
    const db = makeStubDb({
      run: () => {
        throw new Error('UNIQUE constraint failed: users.email');
      },
    });
    const err = thrown(() => createAuthService(db).register({ name: 'Ana', email: 'ana@x.com', password: SENHA }));
    expect(err.status).toBe(409);
  });

  it('não esconde erros inesperados do banco', () => {
    const db = makeStubDb({
      run: () => {
        throw new Error('disco cheio');
      },
    });
    const err = thrown(() => createAuthService(db).register({ name: 'Ana', email: 'ana@x.com', password: SENHA }));
    expect(err.message).toBe('disco cheio');
    expect(err.status).toBeUndefined();
  });

  it.each([
    ['nome vazio', { name: '', email: 'a@x.com', password: SENHA }],
    ['e-mail inválido', { name: 'Ana', email: 'anax.com', password: SENHA }],
    ['senha curta', { name: 'Ana', email: 'a@x.com', password: 'abc123' }],
    ['senha só com letras', { name: 'Ana', email: 'a@x.com', password: 'senhasenha' }],
    ['pedido sem corpo', undefined],
  ])('recusa %s (400)', (_nome, entrada) => {
    const db = makeStubDb();
    expect(thrown(() => createAuthService(db).register(entrada)).status).toBe(400);
    expect(db.run).not.toHaveBeenCalled();
  });
});

describe('authService.login (RF02)', () => {
  const dbComUsuario = () => makeStubDb({ get: (_sql, [email]) => (email === 'ana@x.com' ? linha() : undefined) });

  it('com dados corretos devolve o token e o usuário sem a senha', () => {
    const db = dbComUsuario();
    const result = createAuthService(db).login({ email: 'ana@x.com', password: SENHA });

    expect(result.token).toMatch(/^[0-9a-f]{64}$/);
    expect(result.user).toEqual({ id: 1, name: 'Ana', email: 'ana@x.com', role: 'solicitante' });
    expect(JSON.stringify(result)).not.toContain(HASH);
    expect(result.maxAgeMs).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('no banco fica só o hash do token, nunca o token em si', () => {
    const db = dbComUsuario();
    const { token } = createAuthService(db).login({ email: 'ana@x.com', password: SENHA });
    const [[, params]] = runsWith(db, 'INSERT INTO sessions');
    expect(params[0]).toBe(sha256(token));
    expect(params[0]).not.toBe(token);
    expect(params[1]).toBe(1);
    const expiraEmMs = new Date(params[2]).getTime() - Date.now();
    expect(Math.abs(expiraEmMs - 7 * 24 * 60 * 60 * 1000)).toBeLessThan(5000);
  });

  it('aceita o e-mail com maiúsculas e espaços', () => {
    const result = createAuthService(dbComUsuario()).login({ email: ' ANA@x.com ', password: SENHA });
    expect(result.user.id).toBe(1);
  });

  it('senha errada: 401 com mensagem genérica', () => {
    const err = thrown(() => createAuthService(dbComUsuario()).login({ email: 'ana@x.com', password: 'errada999' }));
    expect(err.status).toBe(401);
    expect(err.message).toBe('E-mail ou senha inválidos');
  });

  it('e-mail inexistente: mesma resposta da senha errada (não revela se o e-mail existe)', () => {
    const err = thrown(() => createAuthService(dbComUsuario()).login({ email: 'ninguem@x.com', password: SENHA }));
    expect(err.status).toBe(401);
    expect(err.message).toBe('E-mail ou senha inválidos');
  });

  it.each([
    [{ email: '', password: '' }],
    [{ email: 'ana@x.com' }],
    [{ password: SENHA }],
    [undefined],
  ])('campos vazios ou ausentes: 400 (%j)', (entrada) => {
    expect(thrown(() => createAuthService(dbComUsuario()).login(entrada)).status).toBe(400);
  });

  it('não cria sessão quando o login falha', () => {
    const db = dbComUsuario();
    thrown(() => createAuthService(db).login({ email: 'ana@x.com', password: 'errada999' }));
    expect(runsWith(db, 'INSERT INTO sessions')).toHaveLength(0);
  });
});

describe('authService.logout e userFromToken (RF02)', () => {
  it('logout apaga a sessão pelo hash do token', () => {
    const db = makeStubDb();
    createAuthService(db).logout('meu-token');
    const [[, params]] = runsWith(db, 'DELETE FROM sessions');
    expect(params).toEqual([sha256('meu-token')]);
  });

  it('logout sem token não faz nada', () => {
    const db = makeStubDb();
    createAuthService(db).logout(null);
    expect(db.run).not.toHaveBeenCalled();
  });

  it('sem token não há usuário e o banco nem é consultado', () => {
    const db = makeStubDb();
    expect(createAuthService(db).userFromToken(null)).toBeNull();
    expect(db.get).not.toHaveBeenCalled();
  });

  it('token válido devolve o usuário público, sem a data de expiração', () => {
    const futuro = new Date(Date.now() + 60_000).toISOString();
    const db = makeStubDb({ get: () => ({ id: 1, name: 'Ana', email: 'ana@x.com', role: 'tecnico', expires_at: futuro }) });
    expect(createAuthService(db).userFromToken('t')).toEqual({ id: 1, name: 'Ana', email: 'ana@x.com', role: 'tecnico' });
  });

  it('token desconhecido devolve null', () => {
    const db = makeStubDb({ get: () => undefined });
    expect(createAuthService(db).userFromToken('t')).toBeNull();
  });

  it('sessão expirada devolve null e a sessão é apagada', () => {
    const passado = new Date(Date.now() - 60_000).toISOString();
    const db = makeStubDb({ get: () => ({ id: 1, name: 'Ana', email: 'a@x.com', role: 'solicitante', expires_at: passado }) });
    expect(createAuthService(db).userFromToken('t')).toBeNull();
    expect(runsWith(db, 'DELETE FROM sessions')).toHaveLength(1);
  });
});
