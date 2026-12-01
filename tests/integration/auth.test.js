import request from 'supertest';
import { describe, it, expect, beforeEach } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/backend/services/authService.js';
import { SENHA, criarUsuario, novoAmbiente } from './helpers.js';

let db;
let app;
beforeEach(() => {
  ({ db, app } = novoAmbiente());
});

const cadastro = { name: 'Ana Lima', email: 'ana@exemplo.com', password: SENHA };

describe('POST /api/auth/register (RF01, RN13, RN14)', () => {
  it('cadastro válido cria uma conta Solicitante (201)', async () => {
    const res = await request(app).post('/api/auth/register').send(cadastro);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Ana Lima', email: 'ana@exemplo.com', role: 'solicitante' });
  });

  it('a resposta nunca traz senha nem hash', async () => {
    const res = await request(app).post('/api/auth/register').send(cadastro);
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash|senha1234/i);
  });

  it('a senha fica guardada com hash no banco, nunca em texto puro (RNF02)', async () => {
    await request(app).post('/api/auth/register').send(cadastro);
    await request(app).post('/api/auth/register').send({ ...cadastro, email: 'bia@exemplo.com' });
    const linhas = db.prepare('SELECT password_hash FROM users').all();
    expect(linhas).toHaveLength(2);
    for (const { password_hash: hash } of linhas) {
      expect(hash).not.toBe(SENHA);
      expect(hash).not.toContain(SENHA);
      expect(verifyPassword(SENHA, hash)).toBe(true);
    }
  });

  it('mesmo enviando perfil Administrador, a conta nasce Solicitante (EP-10)', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...cadastro, role: 'administrador' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('solicitante');
    expect(db.prepare('SELECT role FROM users').get().role).toBe('solicitante');
  });

  it('e-mail já usado: 409, e o banco continua com uma só conta', async () => {
    await request(app).post('/api/auth/register').send(cadastro);
    const res = await request(app).post('/api/auth/register').send({ ...cadastro, name: 'Outra' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('E-mail já cadastrado');
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get().n).toBe(1);
  });

  it('e-mail repetido com letras maiúsculas também é recusado', async () => {
    await request(app).post('/api/auth/register').send(cadastro);
    const res = await request(app).post('/api/auth/register').send({ ...cadastro, email: 'ANA@Exemplo.com' });
    expect(res.status).toBe(409);
  });

  it.each([
    ['e-mail sem @', { email: 'anaexemplo.com' }],
    ['e-mail vazio', { email: '' }],
    ['nome vazio', { name: '' }],
    ['senha só com letras', { password: 'senhasenha' }],
    ['senha só com números', { password: '12345678' }],
  ])('%s: 400 e nada é gravado', async (_nome, troca) => {
    const res = await request(app).post('/api/auth/register').send({ ...cadastro, ...troca });
    expect(res.status).toBe(400);
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get().n).toBe(0);
  });

  it.each([[7, 400], [8, 201], [63, 201], [64, 201], [65, 400]])('senha com %i caracteres: %i (BVA)', async (len, status) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...cadastro, password: `a1${'x'.repeat(len - 2)}` });
    expect(res.status).toBe(status);
  });
});

describe('POST /api/auth/login, logout e me (RF02)', () => {
  beforeEach(() => {
    criarUsuario(db, { name: 'Ana', email: 'ana@exemplo.com', password: SENHA, role: 'solicitante' });
  });

  it('login correto: 200, usuário sem senha e cookie de sessão protegido', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ana@exemplo.com', password: SENHA });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Ana', role: 'solicitante' });
    expect(JSON.stringify(res.body)).not.toMatch(/hash|password/i);
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/^session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it('no banco fica só o hash do token de sessão, não o token', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ana@exemplo.com', password: SENHA });
    const token = res.headers['set-cookie'][0].split(';')[0].replace('session=', '');
    const guardado = db.prepare('SELECT token_hash FROM sessions').get().token_hash;
    expect(guardado).not.toBe(token);
    expect(guardado).toMatch(/^[0-9a-f]{64}$/);
  });

  it('senha errada e e-mail inexistente dão a mesma resposta 401 (EP-12)', async () => {
    const errada = await request(app).post('/api/auth/login').send({ email: 'ana@exemplo.com', password: 'errada999' });
    const inexistente = await request(app).post('/api/auth/login').send({ email: 'ninguem@x.com', password: SENHA });
    expect(errada.status).toBe(401);
    expect(inexistente.status).toBe(401);
    expect(errada.body.error).toBe('E-mail ou senha inválidos');
    expect(inexistente.body).toEqual(errada.body);
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n).toBe(0);
  });

  it('login com campos vazios: 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: '', password: '' });
    expect(res.status).toBe(400);
  });

  it('GET /me com login devolve o usuário; sem login, 401', async () => {
    const agent = request.agent(app);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    await agent.post('/api/auth/login').send({ email: 'ana@exemplo.com', password: SENHA });
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('ana@exemplo.com');
  });

  it('depois do logout a rota protegida passa a dar 401 (EP-13)', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: 'ana@exemplo.com', password: SENHA });
    expect((await agent.get('/api/tickets')).status).toBe(200);

    const saida = await agent.post('/api/auth/logout');
    expect(saida.status).toBe(200);
    expect((await agent.get('/api/tickets')).status).toBe(401);
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n).toBe(0);
  });

  it('o cookie de uma sessão apagada não volta a valer', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: 'ana@exemplo.com', password: SENHA });
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    await agent.post('/api/auth/logout');
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });

  it('sessão expirada não vale: 401', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: 'ana@exemplo.com', password: SENHA });
    db.prepare('UPDATE sessions SET expires_at = ?').run(new Date(Date.now() - 1000).toISOString());
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('cookie com valor inventado não vale: 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'session=token-inventado');
    expect(res.status).toBe(401);
  });

  it('hashPassword gera um valor diferente a cada chamada, mas ambos conferem', () => {
    const a = hashPassword(SENHA);
    const b = hashPassword(SENHA);
    expect(a).not.toBe(b);
    expect(verifyPassword(SENHA, a)).toBe(true);
    expect(verifyPassword(SENHA, b)).toBe(true);
  });
});
