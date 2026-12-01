import request from 'supertest';
import { describe, it, expect, beforeAll } from 'vitest';
import { chamadoValido, montarEquipe, novoAmbiente } from './helpers.js';

let db;
let app;
let eq;
beforeAll(async () => {
  ({ db, app } = novoAmbiente());
  eq = await montarEquipe(db, app);
});

const str = (n) => 'a'.repeat(n);
const abrir = async (agente = eq.agentes.solicitante, dados = chamadoValido) => (await agente.post('/api/tickets').send(dados)).body.ticket;
const detalhe = async (agente, id) => (await agente.get(`/api/tickets/${id}`)).body.ticket;
const contarChamados = () => db.prepare('SELECT COUNT(*) AS n FROM tickets').get().n;
const statusNoBanco = (id) => db.prepare('SELECT status, assigned_to, solution FROM tickets WHERE id = ?').get(id);

describe('POST /api/tickets: abrir chamado (RF05, RN01 a RN04)', () => {
  it('cria o chamado Aberto, do usuário, com histórico de abertura (201)', async () => {
    const res = await eq.agentes.solicitante.post('/api/tickets').send(chamadoValido);
    expect(res.status).toBe(201);
    const t = res.body.ticket;
    expect(t).toMatchObject({ title: chamadoValido.title, status: 'Aberto', priority: 'Alta', category: 'Hardware', requesterName: 'Ana', assignedTo: null });
    expect(t.history).toHaveLength(1);
    expect(t.history[0]).toMatchObject({ action: 'aberto', toStatus: 'Aberto', userName: 'Ana' });
    expect(statusNoBanco(t.id).status).toBe('Aberto');
  });

  it('cada chamado recebe um identificador único (EP-33)', async () => {
    const a = await abrir();
    const b = await abrir();
    expect(a.id).not.toBe(b.id);
    expect(a.status).toBe('Aberto');
    expect(b.status).toBe('Aberto');
  });

  it('campos extras do pedido são ignorados: não dá para abrir já Concluído nem em nome de outra pessoa', async () => {
    const res = await eq.agentes.solicitante
      .post('/api/tickets')
      .send({ ...chamadoValido, status: 'Concluído', requester_id: eq.dados.outroSolicitante.id, assigned_to: eq.dados.tecnico.id });
    expect(res.status).toBe(201);
    expect(res.body.ticket.status).toBe('Aberto');
    expect(res.body.ticket.requesterName).toBe('Ana');
    expect(res.body.ticket.assignedTo).toBeNull();
  });

  it('sem login: 401 e nada é gravado', async () => {
    const antes = contarChamados();
    expect((await request(app).post('/api/tickets').send(chamadoValido)).status).toBe(401);
    expect(contarChamados()).toBe(antes);
  });

  it.each([[0, 400], [1, 201], [99, 201], [100, 201], [101, 400]])('título com %i caracteres: %i (BVA)', async (len, status) => {
    const res = await eq.agentes.solicitante.post('/api/tickets').send({ ...chamadoValido, title: str(len) });
    expect(res.status).toBe(status);
  });

  it.each([[9, 400], [10, 201], [999, 201], [1000, 201], [1001, 400]])('descrição com %i caracteres: %i (BVA)', async (len, status) => {
    const res = await eq.agentes.solicitante.post('/api/tickets').send({ ...chamadoValido, description: str(len) });
    expect(res.status).toBe(status);
  });

  it.each([['Baixa', 201], ['Média', 201], ['Alta', 201], ['Urgente', 400], ['', 400]])('prioridade %j: %i (EP)', async (priority, status) => {
    const res = await eq.agentes.solicitante.post('/api/tickets').send({ ...chamadoValido, priority });
    expect(res.status).toBe(status);
  });

  it.each([['Hardware', 201], ['Software', 201], ['Rede', 201], ['Acesso e conta', 201], ['Outros', 201], ['Impressora', 400], ['', 400]])(
    'categoria %j: %i (EP)',
    async (category, status) => {
      const res = await eq.agentes.solicitante.post('/api/tickets').send({ ...chamadoValido, category });
      expect(res.status).toBe(status);
    },
  );

  it('chamado recusado não deixa nada no banco', async () => {
    const antes = contarChamados();
    await eq.agentes.solicitante.post('/api/tickets').send({ ...chamadoValido, title: '' });
    expect(contarChamados()).toBe(antes);
  });

  it('texto com aspas e comandos SQL é guardado como texto comum e o banco continua inteiro', async () => {
    const titulo = "'); DROP TABLE users;--";
    const res = await eq.agentes.solicitante.post('/api/tickets').send({ ...chamadoValido, title: titulo });
    expect(res.status).toBe(201);
    expect(res.body.ticket.title).toBe(titulo);
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get().n).toBe(5);
  });
});

describe('GET /api/tickets e /api/tickets/:id: quem vê o quê (RF06, RN05, RN06)', () => {
  it('solicitante só vê os próprios chamados (EP-14)', async () => {
    const minha = await abrir(eq.agentes.solicitante);
    const deBia = await abrir(eq.agentes.outroSolicitante);
    const res = await eq.agentes.solicitante.get('/api/tickets');
    const ids = res.body.tickets.map((t) => t.id);
    expect(ids).toContain(minha.id);
    expect(ids).not.toContain(deBia.id);
    expect(res.body.tickets.every((t) => t.requesterName === 'Ana')).toBe(true);
  });

  it('solicitante não abre o chamado de outra pessoa: 403 (EP-15)', async () => {
    const deBia = await abrir(eq.agentes.outroSolicitante);
    expect((await eq.agentes.solicitante.get(`/api/tickets/${deBia.id}`)).status).toBe(403);
  });

  it('técnico vê chamado Aberto de qualquer solicitante (EP-16)', async () => {
    const t = await abrir();
    expect((await eq.agentes.tecnico.get(`/api/tickets/${t.id}`)).status).toBe(200);
    const ids = (await eq.agentes.tecnico.get('/api/tickets')).body.tickets.map((x) => x.id);
    expect(ids).toContain(t.id);
  });

  it('técnico não vê chamado Em andamento de outro técnico: 403 (EP-17)', async () => {
    const t = await abrir();
    await eq.agentes.tecnico.post(`/api/tickets/${t.id}/assume`);
    expect((await eq.agentes.tecnico.get(`/api/tickets/${t.id}`)).status).toBe(200);
    expect((await eq.agentes.outroTecnico.get(`/api/tickets/${t.id}`)).status).toBe(403);
    const ids = (await eq.agentes.outroTecnico.get('/api/tickets')).body.tickets.map((x) => x.id);
    expect(ids).not.toContain(t.id);
  });

  it('técnico vê o chamado que ele mesmo abriu', async () => {
    const t = await abrir(eq.agentes.tecnico);
    await eq.agentes.outroTecnico.post(`/api/tickets/${t.id}/assume`);
    expect((await eq.agentes.tecnico.get(`/api/tickets/${t.id}`)).status).toBe(200);
  });

  it('administrador vê qualquer chamado, inclusive Em andamento de um técnico', async () => {
    const t = await abrir();
    await eq.agentes.tecnico.post(`/api/tickets/${t.id}/assume`);
    expect((await eq.agentes.admin.get(`/api/tickets/${t.id}`)).status).toBe(200);
    const ids = (await eq.agentes.admin.get('/api/tickets')).body.tickets.map((x) => x.id);
    expect(ids).toContain(t.id);
  });

  it('o detalhe traz comentários e histórico', async () => {
    const t = await abrir();
    const d = await detalhe(eq.agentes.solicitante, t.id);
    expect(Array.isArray(d.comments)).toBe(true);
    expect(Array.isArray(d.history)).toBe(true);
  });

  it('chamado que não existe: 404; identificador inválido: 400; sem login: 401', async () => {
    expect((await eq.agentes.solicitante.get('/api/tickets/999999')).status).toBe(404);
    expect((await eq.agentes.solicitante.get('/api/tickets/abc')).status).toBe(400);
    expect((await request(app).get('/api/tickets/1')).status).toBe(401);
  });

  it('a lista vem do mais novo para o mais antigo', async () => {
    const a = await abrir();
    const b = await abrir();
    const ids = (await eq.agentes.solicitante.get('/api/tickets')).body.tickets.map((t) => t.id);
    expect(ids.indexOf(b.id)).toBeLessThan(ids.indexOf(a.id));
  });

  it('filtros por status e prioridade devolvem só o que combina (RF10)', async () => {
    const baixa = await abrir(eq.agentes.solicitante, { ...chamadoValido, priority: 'Baixa' });
    await eq.agentes.tecnico.post(`/api/tickets/${baixa.id}/assume`);
    const porStatus = await eq.agentes.admin.get('/api/tickets?status=Em andamento');
    expect(porStatus.status).toBe(200);
    expect(porStatus.body.tickets.length).toBeGreaterThan(0);
    expect(porStatus.body.tickets.every((t) => t.status === 'Em andamento')).toBe(true);

    const porPrioridade = await eq.agentes.admin.get('/api/tickets?priority=Baixa');
    expect(porPrioridade.body.tickets.every((t) => t.priority === 'Baixa')).toBe(true);

    const combinado = await eq.agentes.admin.get('/api/tickets?status=Em andamento&priority=Baixa');
    expect(combinado.body.tickets.map((t) => t.id)).toContain(baixa.id);
    expect(combinado.body.tickets.every((t) => t.status === 'Em andamento' && t.priority === 'Baixa')).toBe(true);
  });

  it.each(['status=Pausado', 'priority=Crítica', "status=Aberto' OR '1'='1"])('filtro inválido %s: 400', async (consulta) => {
    expect((await eq.agentes.admin.get(`/api/tickets?${consulta}`)).status).toBe(400);
  });
});

describe('assumir chamado (RF07, RN07, RN09)', () => {
  it('técnico assume: vira Em andamento, é o responsável e o histórico registra (EP-20)', async () => {
    const t = await abrir();
    const res = await eq.agentes.tecnico.post(`/api/tickets/${t.id}/assume`);
    expect(res.status).toBe(200);
    expect(res.body.ticket).toMatchObject({ status: 'Em andamento', assigneeName: 'Carlos', assignedTo: eq.dados.tecnico.id });
    const hist = res.body.ticket.history;
    expect(hist.map((h) => h.action)).toEqual(['aberto', 'assumido']);
    expect(hist[1]).toMatchObject({ fromStatus: 'Aberto', toStatus: 'Em andamento', userName: 'Carlos' });
  });

  it('administrador também pode assumir', async () => {
    const t = await abrir();
    const res = await eq.agentes.admin.post(`/api/tickets/${t.id}/assume`);
    expect(res.status).toBe(200);
    expect(res.body.ticket.assigneeName).toBe('Adm');
  });

  it('solicitante não assume: 403 e o chamado continua Aberto (EP-26)', async () => {
    const t = await abrir();
    expect((await eq.agentes.solicitante.post(`/api/tickets/${t.id}/assume`)).status).toBe(403);
    expect(statusNoBanco(t.id).status).toBe('Aberto');
  });

  it('sem login: 401', async () => {
    const t = await abrir();
    expect((await request(app).post(`/api/tickets/${t.id}/assume`)).status).toBe(401);
  });

  it('chamado que não existe: 404', async () => {
    expect((await eq.agentes.tecnico.post('/api/tickets/999999/assume')).status).toBe(404);
  });

  it('assumir chamado que já tem responsável: 409 e o responsável não muda (EP-25)', async () => {
    const t = await abrir();
    await eq.agentes.tecnico.post(`/api/tickets/${t.id}/assume`);
    const res = await eq.agentes.outroTecnico.post(`/api/tickets/${t.id}/assume`);
    expect(res.status).toBe(409);
    expect(statusNoBanco(t.id).assigned_to).toBe(eq.dados.tecnico.id);
  });

  it('dois técnicos assumindo ao mesmo tempo: só um consegue', async () => {
    const t = await abrir();
    const [a, b] = await Promise.all([
      eq.agentes.tecnico.post(`/api/tickets/${t.id}/assume`),
      eq.agentes.outroTecnico.post(`/api/tickets/${t.id}/assume`),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const assumidos = db.prepare("SELECT COUNT(*) AS n FROM ticket_history WHERE ticket_id = ? AND action = 'assumido'").get(t.id).n;
    expect(assumidos).toBe(1);
  });
});

describe('mudar status: devolver, concluir e regras (RF07, RF08, RN08, RN10, RN11)', () => {
  const assumido = async (agente = eq.agentes.tecnico) => {
    const t = await abrir();
    await agente.post(`/api/tickets/${t.id}/assume`);
    return t;
  };
  const mudar = (agente, id, corpo) => agente.patch(`/api/tickets/${id}/status`).send(corpo);
  const solucao = 'Troquei a fonte de energia e voltou a ligar';

  it('não dá para pular etapa: Aberto direto para Concluído é recusado (409, EP-23)', async () => {
    const t = await abrir();
    const res = await mudar(eq.agentes.tecnico, t.id, { status: 'Concluído', solution: solucao });
    expect(res.status).toBe(409);
    expect(statusNoBanco(t.id).status).toBe('Aberto');
  });

  it('status inexistente: 400', async () => {
    const t = await assumido();
    expect((await mudar(eq.agentes.tecnico, t.id, { status: 'Pausado' })).status).toBe(400);
  });

  it('solicitante não muda status: 403 (EP-26)', async () => {
    const t = await assumido();
    expect((await mudar(eq.agentes.solicitante, t.id, { status: 'Aberto' })).status).toBe(403);
  });

  it('sem login: 401', async () => {
    const t = await assumido();
    expect((await request(app).patch(`/api/tickets/${t.id}/status`).send({ status: 'Aberto' })).status).toBe(401);
  });

  it('o responsável devolve à fila: Aberto, sem responsável, histórico registra (EP-22)', async () => {
    const t = await assumido();
    const res = await mudar(eq.agentes.tecnico, t.id, { status: 'Aberto' });
    expect(res.status).toBe(200);
    expect(res.body.ticket).toMatchObject({ status: 'Aberto', assignedTo: null, assigneeName: null });
    expect(res.body.ticket.history.map((h) => h.action)).toEqual(['aberto', 'assumido', 'devolvido']);
  });

  it('depois de devolvido, outro técnico pode assumir', async () => {
    const t = await assumido();
    await mudar(eq.agentes.tecnico, t.id, { status: 'Aberto' });
    const res = await eq.agentes.outroTecnico.post(`/api/tickets/${t.id}/assume`);
    expect(res.status).toBe(200);
    expect(res.body.ticket.assigneeName).toBe('Davi');
  });

  it('outro técnico não devolve nem conclui o chamado: 403 (EP-17)', async () => {
    const t = await assumido();
    expect((await mudar(eq.agentes.outroTecnico, t.id, { status: 'Aberto' })).status).toBe(403);
    expect((await mudar(eq.agentes.outroTecnico, t.id, { status: 'Concluído', solution: solucao })).status).toBe(403);
    expect(statusNoBanco(t.id).status).toBe('Em andamento');
  });

  it('chamado Aberto não pode "voltar" para Aberto: 409', async () => {
    const t = await abrir();
    expect((await mudar(eq.agentes.tecnico, t.id, { status: 'Aberto' })).status).toBe(409);
  });

  it('o responsável conclui com solução: Concluído, o solicitante vê a solução e o histórico (EP-21)', async () => {
    const t = await assumido();
    const res = await mudar(eq.agentes.tecnico, t.id, { status: 'Concluído', solution: solucao });
    expect(res.status).toBe(200);
    expect(res.body.ticket).toMatchObject({ status: 'Concluído', solution: solucao });

    const visto = await detalhe(eq.agentes.solicitante, t.id);
    expect(visto.solution).toBe(solucao);
    expect(visto.status).toBe('Concluído');
    expect(visto.history.map((h) => h.action)).toEqual(['aberto', 'assumido', 'concluido']);
    expect(visto.history[2]).toMatchObject({ fromStatus: 'Em andamento', toStatus: 'Concluído', userName: 'Carlos' });
  });

  it('administrador conclui chamado que está com um técnico', async () => {
    const t = await assumido();
    expect((await mudar(eq.agentes.admin, t.id, { status: 'Concluído', solution: solucao })).status).toBe(200);
  });

  it.each([[0, 400], [9, 400], [10, 200], [999, 200], [1000, 200], [1001, 400]])('solução com %i caracteres: %i (BVA)', async (len, status) => {
    const t = await assumido();
    const res = await mudar(eq.agentes.tecnico, t.id, { status: 'Concluído', solution: str(len) });
    expect(res.status).toBe(status);
    expect(statusNoBanco(t.id).status).toBe(status === 200 ? 'Concluído' : 'Em andamento');
  });

  it('concluir sem enviar a solução: 400 e o status continua Em andamento', async () => {
    const t = await assumido();
    expect((await mudar(eq.agentes.tecnico, t.id, { status: 'Concluído' })).status).toBe(400);
    expect(statusNoBanco(t.id).status).toBe('Em andamento');
  });

  it.each(['Aberto', 'Em andamento', 'Concluído'])('chamado Concluído não vira %s: 409, nem para o administrador (EP-24)', async (para) => {
    const t = await assumido();
    await mudar(eq.agentes.tecnico, t.id, { status: 'Concluído', solution: solucao });
    const antes = statusNoBanco(t.id);
    const res = await mudar(eq.agentes.admin, t.id, { status: para, solution: solucao });
    expect(res.status).toBe(409);
    expect(statusNoBanco(t.id)).toEqual(antes);
  });

  it('o histórico não pode ser alterado nem o chamado apagado: as rotas não existem', async () => {
    const t = await assumido();
    expect((await eq.agentes.admin.delete(`/api/tickets/${t.id}`)).status).toBe(404);
    expect((await eq.agentes.admin.patch(`/api/tickets/${t.id}/history`).send({ action: 'x' })).status).toBe(404);
    expect((await eq.agentes.admin.delete(`/api/tickets/${t.id}/history/1`)).status).toBe(404);
  });
});

describe('POST /api/tickets/:id/comments (RF08, RN15)', () => {
  const comentar = (agente, id, text) => agente.post(`/api/tickets/${id}/comments`).send({ text });

  it('o solicitante comenta e o comentário aparece no chamado com autor e data', async () => {
    const t = await abrir();
    const res = await comentar(eq.agentes.solicitante, t.id, '  Preciso disso hoje  ');
    expect(res.status).toBe(201);
    expect(res.body.comment).toMatchObject({ text: 'Preciso disso hoje', authorName: 'Ana' });
    const d = await detalhe(eq.agentes.solicitante, t.id);
    expect(d.comments).toHaveLength(1);
    expect(d.comments[0]).toMatchObject({ text: 'Preciso disso hoje', authorName: 'Ana' });
  });

  it('a conversa mantém a ordem de envio entre solicitante e técnico', async () => {
    const t = await abrir();
    await eq.agentes.tecnico.post(`/api/tickets/${t.id}/assume`);
    await comentar(eq.agentes.tecnico, t.id, 'Já estou verificando');
    await comentar(eq.agentes.solicitante, t.id, 'Obrigada');
    const d = await detalhe(eq.agentes.admin, t.id);
    expect(d.comments.map((c) => c.authorName)).toEqual(['Carlos', 'Ana']);
  });

  it.each([[0, 400], [1, 201], [499, 201], [500, 201], [501, 400]])('comentário com %i caracteres: %i (BVA)', async (len, status) => {
    const t = await abrir();
    expect((await comentar(eq.agentes.solicitante, t.id, str(len))).status).toBe(status);
  });

  it('quem não pode ver o chamado não comenta: 403 (EP-50)', async () => {
    const t = await abrir();
    expect((await comentar(eq.agentes.outroSolicitante, t.id, 'oi')).status).toBe(403);
    expect((await detalhe(eq.agentes.solicitante, t.id)).comments).toHaveLength(0);
  });

  it('chamado Concluído não aceita comentário: 409 (EP-28)', async () => {
    const t = await abrir();
    await eq.agentes.tecnico.post(`/api/tickets/${t.id}/assume`);
    await eq.agentes.tecnico.patch(`/api/tickets/${t.id}/status`).send({ status: 'Concluído', solution: 'Troquei a fonte e voltou a ligar' });
    expect((await comentar(eq.agentes.solicitante, t.id, 'obrigada')).status).toBe(409);
  });

  it('sem login: 401; chamado inexistente: 404', async () => {
    const t = await abrir();
    expect((await request(app).post(`/api/tickets/${t.id}/comments`).send({ text: 'oi' })).status).toBe(401);
    expect((await comentar(eq.agentes.solicitante, 999999, 'oi')).status).toBe(404);
  });
});
