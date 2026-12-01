import { openDatabase } from './db.js';
import { hashPassword } from '../services/authService.js';

// Cria usuários de demonstração. As senhas abaixo são só para uso local: troque-as em produção.
const DEMO_USERS = [
  { name: 'Administrador', email: 'admin@helpdesk.local', password: 'Admin12345', role: 'administrador' },
  { name: 'Carlos Técnico', email: 'tecnico@helpdesk.local', password: 'Tecnico12345', role: 'tecnico' },
  { name: 'Mariana Solicitante', email: 'solicitante@helpdesk.local', password: 'Solicit12345', role: 'solicitante' },
];

const db = openDatabase();
const insert = db.prepare(
  'INSERT OR IGNORE INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
);
for (const u of DEMO_USERS) {
  const info = insert.run(u.name, u.email, hashPassword(u.password), u.role, new Date().toISOString());
  console.log(`${info.changes ? 'Criado' : 'Já existia'}: ${u.email} (${u.role})`);
}
db.close();
