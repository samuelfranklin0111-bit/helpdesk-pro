import { describe, it, expect } from 'vitest';
import { createTicketService } from '../../src/backend/services/ticketService.js';
import { makeStubDb, runsWith, thrown } from './helpers/stubDb.js';

const str = (n) => 'a'.repeat(n);
const solicitante = { id: 1, name: 'Ana', role: 'solicitante' };
const outroSolicitante = { id: 5, name: 'Bia', role: 'solicitante' };
const tecnico = { id: 2, name: 'Carlos', role: 'tecnico' };
const outroTecnico = { id: 3, name: 'Davi', role: 'tecnico' };
const admin = { id: 9, name: 'Adm', role: 'administrador' };

const linha = (over = {}) => ({
  id: 1,
  title: 'Computador não liga',
  description: 'O computador da sala 3 não liga desde ontem',
  category: 'Hardware',
  priority: 'Alta',
  status: 'Aberto',
  solution: null,
  requester_id: 1,
  assigned_to: null,
  created_at: '2026-11-01T10:00:00.000Z',
  updated_at: '2026-11-01T10:00:00.000Z',
  requester_name: 'Ana',
  assignee_name: null,
  ...over,
});

// Monta o serviço com um banco falso que "tem" apenas o chamado informado.
function montar(row, { updateChanges = 1 } = {}) {
  const db = makeStubDb({
    get: (sql) => (sql.includes('WHERE t.id = ?') ? row : undefined),
    run: (sql) => (sql.includes('UPDATE tickets') ? { changes: updateChanges } : { changes: 1, lastInsertRowid: 10 }),
  });
  return { db, service: createTicketService(db) };
}

const dadosValidos = {
  title: 'Computador não liga',
  description: 'O computador da sala 3 não liga desde ontem',
  category: 'Hardware',
  priority: 'Alta',
};

describe('ticketService.create (RF05, RN01 a RN04)', () => {
  it('cria o chamado Aberto, do usuário, e registra no histórico', () => {
    const { db, service } = montar(linha());
    const ticket = service.create(solicitante, dadosValidos);

    const [[, params]] = runsWith(db, 'INSERT INTO tickets');
    expect(params.slice(0, 5)).toEqual([dadosValidos.title, dadosValidos.description, 'Hardware', 'Alta', 1]);
    expect(runsWith(db, "VALUES (?, ?, ?, ?, 'Aberto'")).toHaveLength(1);

    const [[, hist]] = runsWith(db, 'INSERT INTO ticket_history');
    expect(hist.slice(0, 5)).toEqual([10, 1, 'aberto', null, 'Aberto']);
    expect(ticket.status).toBe('Aberto');
    expect(ticket.comments).toEqual([]);
    expect(ticket.history).toEqual([]);
  });

  it('corta os espaços das pontas do título e da descrição', () => {
    const { db, service } = montar(linha());
    service.create(solicitante, { ...dadosValidos, title: '  Teclado  ', description: `  ${dadosValidos.description}  ` });
    const [[, params]] = runsWith(db, 'INSERT INTO tickets');
    expect(params[0]).toBe('Teclado');
    expect(params[1]).toBe(dadosValidos.description);
  });

  describe('título: valores limite (BVA)', () => {
    it.each([[0, false], [1, true], [99, true], [100, true], [101, false]])('com %i caracteres: aceito = %s', (len, ok) => {
      const { db, service } = montar(linha());
      const err = thrown(() => service.create(solicitante, { ...dadosValidos, title: str(len) }));
      if (ok) expect(err).toBeNull();
      else {
        expect(err.status).toBe(400);
        expect(runsWith(db, 'INSERT INTO tickets')).toHaveLength(0);
      }
    });
  });

  describe('descrição: valores limite (BVA)', () => {
    it.each([[9, false], [10, true], [999, true], [1000, true], [1001, false]])('com %i caracteres: aceito = %s', (len, ok) => {
      const { service } = montar(linha());
      const err = thrown(() => service.create(solicitante, { ...dadosValidos, description: str(len) }));
      if (ok) expect(err).toBeNull();
      else expect(err.status).toBe(400);
    });
  });

  describe('prioridade e categoria (EP)', () => {
    it.each(['Baixa', 'Média', 'Alta'])('prioridade %s é válida', (priority) => {
      const { service } = montar(linha());
      expect(thrown(() => service.create(solicitante, { ...dadosValidos, priority }))).toBeNull();
    });

    it.each(['Urgente', '', undefined])('prioridade %j é recusada', (priority) => {
      const { service } = montar(linha());
      expect(thrown(() => service.create(solicitante, { ...dadosValidos, priority })).status).toBe(400);
    });

    it.each(['Hardware', 'Software', 'Rede', 'Acesso e conta', 'Outros'])('categoria %s é válida', (category) => {
      const { service } = montar(linha());
      expect(thrown(() => service.create(solicitante, { ...dadosValidos, category }))).toBeNull();
    });

    it.each(['Impressora', '', undefined])('categoria %j é recusada', (category) => {
      const { service } = montar(linha());
      expect(thrown(() => service.create(solicitante, { ...dadosValidos, category })).status).toBe(400);
    });
  });

  it('pedido sem corpo é recusado', () => {
    const { service } = montar(linha());
    expect(thrown(() => service.create(solicitante, undefined)).status).toBe(400);
  });
});

describe('ticketService.list (RF06, RF10, RN05, RN06)', () => {
  it('solicitante: filtra pelo próprio id e aplica os filtros de status e prioridade', () => {
    const db = makeStubDb({ all: () => [linha()] });
    const lista = createTicketService(db).list(solicitante, { status: 'Aberto', priority: 'Alta' });

    const [sql, params] = db.all.mock.calls[0];
    expect(sql).toContain('t.requester_id = ?');
    expect(sql).toContain('t.status = ?');
    expect(sql).toContain('t.priority = ?');
    expect(params).toEqual([1, 'Aberto', 'Alta']);
    expect(lista[0]).toMatchObject({ id: 1, requesterName: 'Ana', assigneeName: null, status: 'Aberto' });
  });

  it('administrador não leva filtro de dono', () => {
    const db = makeStubDb();
    createTicketService(db).list(admin);
    expect(db.all.mock.calls[0][1]).toEqual([]);
  });

  it('técnico leva a regra de visibilidade do técnico', () => {
    const db = makeStubDb();
    createTicketService(db).list(tecnico);
    const [sql, params] = db.all.mock.calls[0];
    expect(sql).toContain("t.status = 'Aberto' OR t.assigned_to = ?");
    expect(params).toEqual([2, 2]);
  });

  it.each([[{ status: 'Pausado' }], [{ priority: 'Crítica' }]])('filtro inválido %j: 400, sem consultar o banco', (filtros) => {
    const db = makeStubDb();
    expect(thrown(() => createTicketService(db).list(solicitante, filtros)).status).toBe(400);
    expect(db.all).not.toHaveBeenCalled();
  });
});

describe('ticketService.get (RF06, RN05, RN06)', () => {
  it('devolve o chamado com comentários e histórico', () => {
    const { service } = montar(linha());
    const ticket = service.get(solicitante, 1);
    expect(ticket).toMatchObject({ id: 1, title: 'Computador não liga' });
    expect(ticket.comments).toEqual([]);
    expect(ticket.history).toEqual([]);
  });

  it('chamado que não existe: 404', () => {
    const { service } = montar(undefined);
    expect(thrown(() => service.get(solicitante, 1)).status).toBe(404);
  });

  it('identificador inválido: 400', () => {
    const { service } = montar(linha());
    expect(thrown(() => service.get(solicitante, 'abc')).status).toBe(400);
  });

  it('solicitante não vê o chamado de outra pessoa: 403', () => {
    const { service } = montar(linha());
    expect(thrown(() => service.get(outroSolicitante, 1)).status).toBe(403);
  });

  it('técnico vê chamado Aberto, mas não o Em andamento de outro técnico', () => {
    expect(thrown(() => montar(linha()).service.get(tecnico, 1))).toBeNull();
    const emAndamento = linha({ status: 'Em andamento', assigned_to: 3 });
    expect(thrown(() => montar(emAndamento).service.get(tecnico, 1)).status).toBe(403);
  });

  it('administrador vê qualquer chamado', () => {
    const emAndamento = linha({ status: 'Em andamento', assigned_to: 3 });
    expect(thrown(() => montar(emAndamento).service.get(admin, 1))).toBeNull();
  });
});

describe('ticketService.changeStatus: quem pode mudar (RN07)', () => {
  it('solicitante não muda status: 403 (EP-26)', () => {
    const { db, service } = montar(linha());
    expect(thrown(() => service.changeStatus(solicitante, 1, { status: 'Em andamento' })).status).toBe(403);
    expect(db.run).not.toHaveBeenCalled();
  });

  it('status inexistente: 400', () => {
    const { service } = montar(linha());
    expect(thrown(() => service.changeStatus(tecnico, 1, { status: 'Pausado' })).status).toBe(400);
  });

  it('chamado que não existe: 404', () => {
    const { service } = montar(undefined);
    expect(thrown(() => service.changeStatus(tecnico, 1, { status: 'Em andamento' })).status).toBe(404);
  });

  it('identificador inválido: 400', () => {
    const { service } = montar(linha());
    expect(thrown(() => service.changeStatus(tecnico, 'x', { status: 'Em andamento' })).status).toBe(400);
  });
});

describe('ticketService.changeStatus: assumir (RN08, RN09)', () => {
  it('técnico assume chamado Aberto: vira responsável e o histórico registra', () => {
    const { db, service } = montar(linha());
    service.changeStatus(tecnico, 1, { status: 'Em andamento' });

    const [[, params]] = runsWith(db, "SET status = 'Em andamento'");
    expect(params[0]).toBe(2);
    expect(params[2]).toBe(1);
    const [[, hist]] = runsWith(db, 'INSERT INTO ticket_history');
    expect(hist.slice(0, 5)).toEqual([1, 2, 'assumido', 'Aberto', 'Em andamento']);
  });

  it('administrador também pode assumir', () => {
    const { db, service } = montar(linha());
    service.changeStatus(admin, 1, { status: 'Em andamento' });
    expect(runsWith(db, "SET status = 'Em andamento'")[0][1][0]).toBe(9);
  });

  it('se outro técnico assumiu ao mesmo tempo (nenhuma linha alterada): 409 e sem histórico', () => {
    const { db, service } = montar(linha(), { updateChanges: 0 });
    const err = thrown(() => service.changeStatus(tecnico, 1, { status: 'Em andamento' }));
    expect(err.status).toBe(409);
    expect(err.message).toContain('já foi assumido');
    expect(runsWith(db, 'INSERT INTO ticket_history')).toHaveLength(0);
  });

  it('chamado que já está Em andamento não pode ser assumido de novo: 409', () => {
    const { db, service } = montar(linha({ status: 'Em andamento', assigned_to: 3 }));
    expect(thrown(() => service.changeStatus(tecnico, 1, { status: 'Em andamento' })).status).toBe(409);
    expect(db.run).not.toHaveBeenCalled();
  });
});

describe('ticketService.changeStatus: concluir (RN08, RN10, RN11)', () => {
  const emAndamento = (over = {}) => linha({ status: 'Em andamento', assigned_to: 2, assignee_name: 'Carlos', ...over });
  const solucao = 'Troquei a fonte de energia e voltou a ligar';

  it('responsável conclui com solução: grava a solução e registra no histórico', () => {
    const { db, service } = montar(emAndamento());
    service.changeStatus(tecnico, 1, { status: 'Concluído', solution: `  ${solucao}  ` });

    const [[, params]] = runsWith(db, "SET status = 'Concluído'");
    expect(params[0]).toBe(solucao);
    const [[, hist]] = runsWith(db, 'INSERT INTO ticket_history');
    expect(hist.slice(0, 5)).toEqual([1, 2, 'concluido', 'Em andamento', 'Concluído']);
  });

  it('administrador pode concluir chamado de outro técnico', () => {
    const { service } = montar(emAndamento());
    expect(thrown(() => service.changeStatus(admin, 1, { status: 'Concluído', solution: solucao }))).toBeNull();
  });

  it('outro técnico não pode concluir: 403', () => {
    const { db, service } = montar(emAndamento());
    expect(thrown(() => service.changeStatus(outroTecnico, 1, { status: 'Concluído', solution: solucao })).status).toBe(403);
    expect(db.run).not.toHaveBeenCalled();
  });

  describe('solução: valores limite (BVA)', () => {
    it.each([[9, false], [10, true], [999, true], [1000, true], [1001, false]])('com %i caracteres: aceito = %s', (len, ok) => {
      const { db, service } = montar(emAndamento());
      const err = thrown(() => service.changeStatus(tecnico, 1, { status: 'Concluído', solution: str(len) }));
      if (ok) {
        expect(err).toBeNull();
        expect(runsWith(db, "SET status = 'Concluído'")).toHaveLength(1);
      } else {
        expect(err.status).toBe(400);
        expect(runsWith(db, "SET status = 'Concluído'")).toHaveLength(0);
      }
    });

    it.each([[undefined], [''], [null]])('sem solução (%j): recusado', (solution) => {
      const { service } = montar(emAndamento());
      expect(thrown(() => service.changeStatus(tecnico, 1, { status: 'Concluído', solution })).status).toBe(400);
    });
  });

  it('pular etapa, de Aberto direto para Concluído, é recusado: 409 (EP-23)', () => {
    const { db, service } = montar(linha());
    expect(thrown(() => service.changeStatus(tecnico, 1, { status: 'Concluído', solution: solucao })).status).toBe(409);
    expect(thrown(() => service.changeStatus(admin, 1, { status: 'Concluído', solution: solucao })).status).toBe(409);
    expect(db.run).not.toHaveBeenCalled();
  });

  it.each(['Aberto', 'Em andamento', 'Concluído'])('chamado Concluído não muda para %s: 409 (RN11, EP-24)', (para) => {
    const { db, service } = montar(emAndamento({ status: 'Concluído', solution: solucao }));
    const err = thrown(() => service.changeStatus(admin, 1, { status: para, solution: solucao }));
    expect(err.status).toBe(409);
    expect(err.message).toBe('Chamado concluído não pode ser alterado');
    expect(db.run).not.toHaveBeenCalled();
  });
});

describe('ticketService.changeStatus: devolver à fila (RN08)', () => {
  const emAndamento = linha({ status: 'Em andamento', assigned_to: 2 });

  it('responsável devolve: volta a Aberto, sem responsável, e o histórico registra', () => {
    const { db, service } = montar(emAndamento);
    service.changeStatus(tecnico, 1, { status: 'Aberto' });
    expect(runsWith(db, "SET status = 'Aberto', assigned_to = NULL")).toHaveLength(1);
    const [[, hist]] = runsWith(db, 'INSERT INTO ticket_history');
    expect(hist.slice(0, 5)).toEqual([1, 2, 'devolvido', 'Em andamento', 'Aberto']);
  });

  it('outro técnico não pode devolver: 403', () => {
    const { service } = montar(emAndamento);
    expect(thrown(() => service.changeStatus(outroTecnico, 1, { status: 'Aberto' })).status).toBe(403);
  });

  it('chamado Aberto não pode "voltar" para Aberto: 409 (EP-15)', () => {
    const { service } = montar(linha());
    expect(thrown(() => service.changeStatus(tecnico, 1, { status: 'Aberto' })).status).toBe(409);
  });
});

describe('ticketService.addComment (RF08, RN15)', () => {
  it('comenta no chamado e devolve autor e data', () => {
    const { db, service } = montar(linha());
    const comentario = service.addComment(solicitante, 1, { text: '  Preciso disso hoje  ' });
    expect(comentario).toMatchObject({ id: 10, text: 'Preciso disso hoje', authorName: 'Ana' });
    expect(comentario.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(runsWith(db, 'INSERT INTO comments')[0][1].slice(0, 3)).toEqual([1, 1, 'Preciso disso hoje']);
  });

  describe('texto: valores limite (BVA)', () => {
    it.each([[0, false], [1, true], [499, true], [500, true], [501, false]])('com %i caracteres: aceito = %s', (len, ok) => {
      const { service } = montar(linha());
      const err = thrown(() => service.addComment(solicitante, 1, { text: str(len) }));
      if (ok) expect(err).toBeNull();
      else expect(err.status).toBe(400);
    });
  });

  it('comentário em chamado Concluído: 409', () => {
    const { db, service } = montar(linha({ status: 'Concluído' }));
    expect(thrown(() => service.addComment(solicitante, 1, { text: 'obrigado' })).status).toBe(409);
    expect(db.run).not.toHaveBeenCalled();
  });

  it('quem não pode ver o chamado não pode comentar: 403', () => {
    const { db, service } = montar(linha());
    expect(thrown(() => service.addComment(outroSolicitante, 1, { text: 'oi' })).status).toBe(403);
    expect(db.run).not.toHaveBeenCalled();
  });

  it('chamado que não existe: 404', () => {
    const { service } = montar(undefined);
    expect(thrown(() => service.addComment(solicitante, 1, { text: 'oi' })).status).toBe(404);
  });

  it('pedido sem corpo: 400', () => {
    const { service } = montar(linha());
    expect(thrown(() => service.addComment(solicitante, 1, undefined)).status).toBe(400);
  });
});
