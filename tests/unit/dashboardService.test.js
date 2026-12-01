import { describe, it, expect } from 'vitest';
import { createDashboardService } from '../../src/backend/services/dashboardService.js';
import { makeStubDb, thrown } from './helpers/stubDb.js';

const solicitante = { id: 1, role: 'solicitante' };
const admin = { id: 9, role: 'administrador' };

describe('dashboardService.summary (RF10)', () => {
  const linhas = [
    { status: 'Aberto', priority: 'Alta', n: 2 },
    { status: 'Aberto', priority: 'Baixa', n: 1 },
    { status: 'Concluído', priority: 'Baixa', n: 3 },
  ];

  it('soma os totais por status, por prioridade e o total geral', () => {
    const db = makeStubDb({ all: () => linhas });
    expect(createDashboardService(db).summary(admin)).toEqual({
      total: 6,
      byStatus: { Aberto: 3, 'Em andamento': 0, Concluído: 3 },
      byPriority: { Baixa: 4, Média: 0, Alta: 2 },
    });
  });

  it('sem chamados, todos os totais são zero', () => {
    const db = makeStubDb({ all: () => [] });
    expect(createDashboardService(db).summary(admin)).toEqual({
      total: 0,
      byStatus: { Aberto: 0, 'Em andamento': 0, Concluído: 0 },
      byPriority: { Baixa: 0, Média: 0, Alta: 0 },
    });
  });

  it('o administrador não leva filtro de dono; o solicitante leva o próprio id (RN05)', () => {
    const dbAdmin = makeStubDb();
    createDashboardService(dbAdmin).summary(admin);
    expect(dbAdmin.all.mock.calls[0][1]).toEqual([]);

    const dbSol = makeStubDb();
    createDashboardService(dbSol).summary(solicitante);
    const [sql, params] = dbSol.all.mock.calls[0];
    expect(sql).toContain('t.requester_id = ?');
    expect(params).toEqual([1]);
  });

  it('aplica os filtros de status e prioridade, nessa ordem', () => {
    const db = makeStubDb();
    createDashboardService(db).summary(solicitante, { status: 'Aberto', priority: 'Alta' });
    const [sql, params] = db.all.mock.calls[0];
    expect(sql).toContain('t.status = ?');
    expect(sql).toContain('t.priority = ?');
    expect(params).toEqual([1, 'Aberto', 'Alta']);
  });

  it('filtro vazio é o mesmo que sem filtro', () => {
    const db = makeStubDb();
    createDashboardService(db).summary(admin, { status: '', priority: '' });
    expect(db.all.mock.calls[0][0]).not.toContain('t.status = ?');
    expect(db.all.mock.calls[0][0]).not.toContain('t.priority = ?');
  });

  it.each([
    [{ status: 'Pausado' }],
    [{ priority: 'Crítica' }],
    [{ status: 'aberto' }],
  ])('recusa filtro inválido %j (400) sem consultar o banco', (filtros) => {
    const db = makeStubDb();
    expect(thrown(() => createDashboardService(db).summary(admin, filtros)).status).toBe(400);
    expect(db.all).not.toHaveBeenCalled();
  });
});
