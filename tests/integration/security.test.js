import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createApp } from '../../src/backend/app.js';
import { openDatabase } from '../../src/backend/database/db.js';
import { SENHA, chamadoValido, criarUsuario, montarEquipe, novoAmbiente } from './helpers.js';

describe('RNF03: acesso bloqueado sem login (401) e sem permissão (403)', () => {
  let app;
  let eq;
  beforeAll(async () => {
    const ambiente = novoAmbiente();
    app = ambiente.app;
    eq = await montarEquipe(ambiente.db, app);
  });

  const rotasProtegidas = [
    ['get', '/api/auth/me'],
    ['get', '/api/users'],
    ['patch', '/api/users/1/role'],
    ['post', '/api/tickets'],
    ['get', '/api/tickets'],
    ['get', '/api/tickets/1'],
    ['post', '/api/tickets/1/assume'],
    ['patch', '/api/tickets/1/status'],
    ['post', '/api/tickets/1/comments'],
    ['get', '/api/dashboard'],
  ];

  it.each(rotasProtegidas)('sem login, %s %s responde 401', async (metodo, rota) => {
    const res = await request(app)[metodo](rota).send({});
    expect(res.status).toBe(401);
  });

  it.each([
    ['solicitante', 'get', '/api/users'],
    ['solicitante', 'patch', '/api/users/1/role'],
    ['tecnico', 'get', '/api/users'],
    ['tecnico', 'patch', '/api/users/1/role'],
  ])('%s em %s %s responde 403', async (perfil, metodo, rota) => {
    const res = await eq.agentes[perfil][metodo](rota).send({ role: 'administrador' });
    expect(res.status).toBe(403);
  });

  it('as rotas públicas continuam abertas (cadastro e login)', async () => {
    expect((await request(app).post('/api/auth/register').send({})).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({})).status).toBe(400);
  });

  it('tentativa de injeção de SQL no login não entra (RNF03)', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: "' OR '1'='1", password: "' OR '1'='1" });
    expect([400, 401]).toContain(res.status);
  });

  it('e-mail com aspas no cadastro é recusado como e-mail inválido', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'x', email: "x'--@a.com'; DROP TABLE users;--", password: SENHA });
    expect(res.status).toBe(400);
  });
});

describe('respostas de erro e cabeçalhos de segurança', () => {
  it('rota de API que não existe: 404 em JSON', async () => {
    const { app } = novoAmbiente();
    const res = await request(app).get('/api/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Rota não encontrada' });
  });

  it('JSON quebrado: 400', async () => {
    const { app } = novoAmbiente();
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{quebrado');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('JSON inválido');
  });

  it('corpo grande demais: 413', async () => {
    const { app } = novoAmbiente();
    const res = await request(app).post('/api/auth/login').send({ email: 'a@x.com', password: 'x'.repeat(30000) });
    expect(res.status).toBe(413);
  });

  it('erro inesperado vira 500 sem revelar detalhes internos (RNF05)', async () => {
    const quebrado = {
      transaction: (fn) => fn,
      prepare() {
        throw new Error('segredo-interno: falha na tabela users');
      },
    };
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(createApp({ db: quebrado })).post('/api/auth/login').send({ email: 'a@x.com', password: SENHA });
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Erro interno do servidor' });
    expect(JSON.stringify(res.body)).not.toMatch(/segredo-interno|stack|users/);
    expect(res.text).not.toContain('at ');
    expect(erro).toHaveBeenCalled();
    erro.mockRestore();
  });

  it('envia cabeçalhos de segurança e não mostra a tecnologia do servidor', async () => {
    const { app } = novoAmbiente();
    const res = await request(app).get('/');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('serve a tela do sistema', async () => {
    const { app } = novoAmbiente();
    const pagina = await request(app).get('/');
    expect(pagina.status).toBe(200);
    expect(pagina.text).toContain('HelpDesk Pro');
    expect((await request(app).get('/js/app.js')).status).toBe(200);
    expect((await request(app).get('/css/styles.css')).status).toBe(200);
  });
});

describe('RNF05: os dados continuam salvos depois de reiniciar', () => {
  let pasta;
  beforeAll(() => {
    pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'helpdesk-'));
  });
  afterAll(() => {
    fs.rmSync(pasta, { recursive: true, force: true });
  });

  it('um chamado criado ainda existe depois de fechar e reabrir o banco', async () => {
    const arquivo = path.join(pasta, 'dados', 'helpdesk.db');

    const db1 = openDatabase(arquivo);
    criarUsuario(db1, { name: 'Ana', email: 'ana@x.com', password: SENHA, role: 'solicitante' });
    const app1 = createApp({ db: db1 });
    const agente1 = request.agent(app1);
    await agente1.post('/api/auth/login').send({ email: 'ana@x.com', password: SENHA });
    const criado = (await agente1.post('/api/tickets').send(chamadoValido)).body.ticket;
    db1.close();

    const db2 = openDatabase(arquivo);
    const agente2 = request.agent(createApp({ db: db2 }));
    await agente2.post('/api/auth/login').send({ email: 'ana@x.com', password: SENHA });
    const lista = (await agente2.get('/api/tickets')).body.tickets;
    db2.close();

    expect(lista.map((t) => t.id)).toContain(criado.id);
    expect(lista.find((t) => t.id === criado.id).title).toBe(chamadoValido.title);
  });

  it('as chaves estrangeiras estão ligadas: o banco recusa chamado de um usuário que não existe', () => {
    const db = openDatabase(':memory:');
    expect(db.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1);
    expect(() =>
      db
        .prepare(
          `INSERT INTO tickets (title, description, category, priority, status, requester_id, created_at, updated_at)
           VALUES ('t', 'descrição longa o bastante', 'Rede', 'Baixa', 'Aberto', 999, 'x', 'x')`,
        )
        .run(),
    ).toThrow();
  });

  it('o banco recusa valores fora das regras mesmo sem passar pelo servidor', () => {
    const db = openDatabase(':memory:');
    criarUsuario(db, { name: 'Ana', email: 'ana@x.com', password: SENHA, role: 'solicitante' });
    const inserir = (prioridade) =>
      db
        .prepare(
          `INSERT INTO tickets (title, description, category, priority, status, requester_id, created_at, updated_at)
           VALUES ('t', 'descrição longa o bastante', 'Rede', ?, 'Aberto', 1, 'x', 'x')`,
        )
        .run(prioridade);
    expect(() => inserir('Urgente')).toThrow();
    expect(() => inserir('Alta')).not.toThrow();
  });
});
