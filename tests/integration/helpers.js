import request from 'supertest';
import { expect } from 'vitest';
import { openDatabase } from '../../src/backend/database/db.js';
import { createApp } from '../../src/backend/app.js';
import { hashPassword } from '../../src/backend/services/authService.js';

// Cada teste usa um banco novo, só na memória, e a aplicação de verdade (rotas, serviços e SQLite).
export function novoAmbiente() {
  const db = openDatabase(':memory:');
  const app = createApp({ db });
  return { db, app };
}

// O cadastro comum só cria Solicitante, então técnicos e administradores entram direto pelo banco.
export function criarUsuario(db, { name, email, password, role }) {
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, hashPassword(password), role, new Date().toISOString());
  return { id: Number(info.lastInsertRowid), name, email, password, role };
}

// "agent" guarda o cookie de sessão, como um navegador.
export async function entrar(app, { email, password }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}

export const SENHA = 'senha1234';
export const chamadoValido = {
  title: 'Computador não liga',
  description: 'O computador da sala 3 não liga desde ontem',
  category: 'Hardware',
  priority: 'Alta',
};

// Cria um solicitante, um técnico (dois, se pedir) e um administrador, já com login feito.
export async function montarEquipe(db, app) {
  const dados = {
    solicitante: criarUsuario(db, { name: 'Ana', email: 'ana@x.com', password: SENHA, role: 'solicitante' }),
    outroSolicitante: criarUsuario(db, { name: 'Bia', email: 'bia@x.com', password: SENHA, role: 'solicitante' }),
    tecnico: criarUsuario(db, { name: 'Carlos', email: 'carlos@x.com', password: SENHA, role: 'tecnico' }),
    outroTecnico: criarUsuario(db, { name: 'Davi', email: 'davi@x.com', password: SENHA, role: 'tecnico' }),
    admin: criarUsuario(db, { name: 'Adm', email: 'adm@x.com', password: SENHA, role: 'administrador' }),
  };
  const agentes = {};
  for (const [nome, usuario] of Object.entries(dados)) agentes[nome] = await entrar(app, usuario);
  return { dados, agentes };
}
