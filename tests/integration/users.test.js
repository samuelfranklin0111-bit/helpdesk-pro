import request from 'supertest';
import { describe, it, expect, beforeEach } from 'vitest';
import { montarEquipe, novoAmbiente } from './helpers.js';

let db;
let app;
let equipe;
beforeEach(async () => {
  ({ db, app } = novoAmbiente());
  equipe = await montarEquipe(db, app);
});

describe('GET /api/users (RF04)', () => {
  it('administrador lista todos os usuários, sem senha nem hash', async () => {
    const res = await equipe.agentes.admin.get('/api/users');
    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(5);
    expect(res.body.users[0]).toHaveProperty('email');
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
  });

  it.each(['solicitante', 'tecnico'])('%s não lista usuários: 403', async (perfil) => {
    const res = await equipe.agentes[perfil].get('/api/users');
    expect(res.status).toBe(403);
  });

  it('sem login: 401', async () => {
    expect((await request(app).get('/api/users')).status).toBe(401);
  });
});

describe('PATCH /api/users/:id/role (RF04, RN13)', () => {
  it('administrador promove um solicitante a técnico, e o banco muda', async () => {
    const res = await equipe.agentes.admin.patch(`/api/users/${equipe.dados.solicitante.id}/role`).send({ role: 'tecnico' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('tecnico');
    expect(db.prepare('SELECT role FROM users WHERE id = ?').get(equipe.dados.solicitante.id).role).toBe('tecnico');
  });

  it('o novo perfil vale já na próxima ação do usuário (sessão atual)', async () => {
    await equipe.agentes.admin.patch(`/api/users/${equipe.dados.solicitante.id}/role`).send({ role: 'tecnico' });
    const me = await equipe.agentes.solicitante.get('/api/auth/me');
    expect(me.body.user.role).toBe('tecnico');
  });

  it.each(['gerente', '', 'Administrador'])('perfil inexistente %j: 400 e nada muda', async (role) => {
    const res = await equipe.agentes.admin.patch(`/api/users/${equipe.dados.solicitante.id}/role`).send({ role });
    expect(res.status).toBe(400);
    expect(db.prepare('SELECT role FROM users WHERE id = ?').get(equipe.dados.solicitante.id).role).toBe('solicitante');
  });

  it('usuário que não existe: 404', async () => {
    const res = await equipe.agentes.admin.patch('/api/users/9999/role').send({ role: 'tecnico' });
    expect(res.status).toBe(404);
  });

  it('identificador inválido: 400', async () => {
    const res = await equipe.agentes.admin.patch('/api/users/abc/role').send({ role: 'tecnico' });
    expect(res.status).toBe(400);
  });

  it.each(['solicitante', 'tecnico'])('%s não muda perfil de ninguém: 403 (EP-19)', async (perfil) => {
    const res = await equipe.agentes[perfil].patch(`/api/users/${equipe.dados.outroSolicitante.id}/role`).send({ role: 'administrador' });
    expect(res.status).toBe(403);
    expect(db.prepare('SELECT role FROM users WHERE id = ?').get(equipe.dados.outroSolicitante.id).role).toBe('solicitante');
  });

  it('sem login: 401', async () => {
    const res = await request(app).patch('/api/users/1/role').send({ role: 'tecnico' });
    expect(res.status).toBe(401);
  });
});
