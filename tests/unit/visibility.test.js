import { describe, it, expect } from 'vitest';
import { canViewTicket, visibilityClause } from '../../src/backend/services/visibility.js';

const solicitante = { id: 1, role: 'solicitante' };
const tecnico = { id: 2, role: 'tecnico' };
const admin = { id: 9, role: 'administrador' };

describe('visibilityClause: filtro de quem vê o quê (RN05, RN06)', () => {
  it('administrador vê todos, sem parâmetros', () => {
    expect(visibilityClause(admin)).toEqual({ sql: '1 = 1', params: [] });
  });

  it('solicitante só vê os chamados que ele abriu', () => {
    expect(visibilityClause(solicitante)).toEqual({ sql: 't.requester_id = ?', params: [1] });
  });

  it('técnico vê Abertos, os atribuídos a ele e os que ele abriu', () => {
    const { sql, params } = visibilityClause(tecnico);
    expect(sql).toContain("t.status = 'Aberto'");
    expect(sql).toContain('t.assigned_to = ?');
    expect(sql).toContain('t.requester_id = ?');
    expect(params).toEqual([2, 2]);
  });
});

describe('canViewTicket', () => {
  const chamado = (over) => ({ requester_id: 1, assigned_to: null, status: 'Aberto', ...over });

  it('administrador vê qualquer chamado', () => {
    expect(canViewTicket(admin, chamado({ requester_id: 50, status: 'Concluído' }))).toBe(true);
  });

  it('solicitante vê o próprio chamado', () => {
    expect(canViewTicket(solicitante, chamado())).toBe(true);
  });

  it('solicitante não vê o chamado de outra pessoa', () => {
    expect(canViewTicket(solicitante, chamado({ requester_id: 5 }))).toBe(false);
  });

  it('solicitante não ganha acesso por ser "responsável" de algo', () => {
    expect(canViewTicket(solicitante, chamado({ requester_id: 5, assigned_to: 1, status: 'Em andamento' }))).toBe(false);
  });

  it('técnico vê chamado Aberto de qualquer pessoa', () => {
    expect(canViewTicket(tecnico, chamado({ requester_id: 5 }))).toBe(true);
  });

  it('técnico vê o chamado Em andamento que está com ele', () => {
    expect(canViewTicket(tecnico, chamado({ requester_id: 5, assigned_to: 2, status: 'Em andamento' }))).toBe(true);
  });

  it('técnico não vê chamado Em andamento de outro técnico', () => {
    expect(canViewTicket(tecnico, chamado({ requester_id: 5, assigned_to: 3, status: 'Em andamento' }))).toBe(false);
  });

  it('técnico vê o chamado que ele mesmo abriu, em qualquer status', () => {
    expect(canViewTicket(tecnico, chamado({ requester_id: 2, assigned_to: 3, status: 'Em andamento' }))).toBe(true);
  });

  it('técnico não vê chamado concluído de outra pessoa e de outro técnico', () => {
    expect(canViewTicket(tecnico, chamado({ requester_id: 5, assigned_to: 3, status: 'Concluído' }))).toBe(false);
  });
});
