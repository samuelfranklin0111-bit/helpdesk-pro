import request from 'supertest';
import { describe, it, expect, beforeAll } from 'vitest';
import { chamadoValido, montarEquipe, novoAmbiente } from './helpers.js';

let app;
let eq;

// Cenário fixo, criado uma vez:
//  T1 Ana   Alta   Aberto
//  T2 Ana   Baixa  Em andamento (Carlos)
//  T3 Ana   Média  Concluído    (Carlos)
//  T4 Bia   Alta   Aberto
beforeAll(async () => {
  const ambiente = novoAmbiente();
  app = ambiente.app;
  eq = await montarEquipe(ambiente.db, app);
  const abrir = async (agente, priority) => (await agente.post('/api/tickets').send({ ...chamadoValido, priority })).body.ticket;

  await abrir(eq.agentes.solicitante, 'Alta');
  const t2 = await abrir(eq.agentes.solicitante, 'Baixa');
  const t3 = await abrir(eq.agentes.solicitante, 'Média');
  await abrir(eq.agentes.outroSolicitante, 'Alta');

  await eq.agentes.tecnico.post(`/api/tickets/${t2.id}/assume`);
  await eq.agentes.tecnico.post(`/api/tickets/${t3.id}/assume`);
  await eq.agentes.tecnico.patch(`/api/tickets/${t3.id}/status`).send({ status: 'Concluído', solution: 'Troquei a fonte e voltou a ligar' });
});

const resumo = async (agente, consulta = '') => (await agente.get(`/api/dashboard${consulta}`)).body;

describe('GET /api/dashboard: totais por status e prioridade (RF10)', () => {
  it('administrador: totais de todos os chamados', async () => {
    expect(await resumo(eq.agentes.admin)).toEqual({
      total: 4,
      byStatus: { Aberto: 2, 'Em andamento': 1, Concluído: 1 },
      byPriority: { Baixa: 1, Média: 1, Alta: 2 },
    });
  });

  it('solicitante: só os totais dos próprios chamados (RN05)', async () => {
    expect(await resumo(eq.agentes.solicitante)).toEqual({
      total: 3,
      byStatus: { Aberto: 1, 'Em andamento': 1, Concluído: 1 },
      byPriority: { Baixa: 1, Média: 1, Alta: 1 },
    });
    expect((await resumo(eq.agentes.outroSolicitante)).total).toBe(1);
  });

  it('técnico: os Abertos e os que são dele (RN06)', async () => {
    const carlos = await resumo(eq.agentes.tecnico);
    expect(carlos.total).toBe(4);
    expect(carlos.byStatus).toEqual({ Aberto: 2, 'Em andamento': 1, Concluído: 1 });

    const davi = await resumo(eq.agentes.outroTecnico);
    expect(davi.total).toBe(2);
    expect(davi.byStatus).toEqual({ Aberto: 2, 'Em andamento': 0, Concluído: 0 });
  });

  it('a soma dos status e a soma das prioridades batem com o total', async () => {
    for (const agente of Object.values(eq.agentes)) {
      const d = await resumo(agente);
      expect(Object.values(d.byStatus).reduce((a, b) => a + b, 0)).toBe(d.total);
      expect(Object.values(d.byPriority).reduce((a, b) => a + b, 0)).toBe(d.total);
    }
  });

  it('o total do painel é igual ao tamanho da lista de chamados do mesmo usuário', async () => {
    for (const agente of Object.values(eq.agentes)) {
      const lista = (await agente.get('/api/tickets')).body.tickets;
      expect((await resumo(agente)).total).toBe(lista.length);
    }
  });

  it.each([
    ['?status=Aberto', 2],
    ['?status=Concluído', 1],
    ['?priority=Alta', 2],
    ['?status=Aberto&priority=Alta', 2],
    ['?status=Concluído&priority=Alta', 0],
    ['?status=Em andamento&priority=Baixa', 1],
    ['?status=&priority=', 4],
  ])('administrador com filtro %s: %i chamados', async (consulta, esperado) => {
    expect((await resumo(eq.agentes.admin, consulta)).total).toBe(esperado);
  });

  it('o filtro respeita a visibilidade: solicitante com status=Aberto vê só o dele', async () => {
    expect((await resumo(eq.agentes.solicitante, '?status=Aberto')).total).toBe(1);
  });

  it.each(['?status=Pausado', '?priority=Crítica', '?status=aberto', "?status=Aberto' OR '1'='1"])('filtro inválido %s: 400', async (consulta) => {
    expect((await eq.agentes.admin.get(`/api/dashboard${consulta}`)).status).toBe(400);
  });

  it('sem login: 401', async () => {
    expect((await request(app).get('/api/dashboard')).status).toBe(401);
  });
});
