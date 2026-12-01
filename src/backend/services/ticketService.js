import { AppError } from '../../shared/errors.js';
import { CATEGORIES, LIMITS, PRIORITIES, STATUSES } from '../../shared/constants.js';
import {
  parseId,
  validateOneOf,
  validateOptionalOneOf,
  validateText,
} from '../../shared/validation.js';
import { canViewTicket, visibilityClause } from './visibility.js';

const BASE_SELECT = `
  SELECT t.id, t.title, t.description, t.category, t.priority, t.status, t.solution,
         t.requester_id, t.assigned_to, t.created_at, t.updated_at,
         r.name AS requester_name, a.name AS assignee_name
  FROM tickets t
  JOIN users r ON r.id = t.requester_id
  LEFT JOIN users a ON a.id = t.assigned_to`;

const toTicket = (row) => ({
  id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  priority: row.priority,
  status: row.status,
  solution: row.solution,
  requesterId: row.requester_id,
  requesterName: row.requester_name,
  assignedTo: row.assigned_to,
  assigneeName: row.assignee_name,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export function createTicketService(db) {
  const now = () => new Date().toISOString();

  const addHistory = (ticketId, userId, action, fromStatus, toStatus) =>
    db
      .prepare(
        'INSERT INTO ticket_history (ticket_id, user_id, action, from_status, to_status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(ticketId, userId, action, fromStatus, toStatus, now());

  const findRow = (id) => db.prepare(`${BASE_SELECT} WHERE t.id = ?`).get(id);

  function getVisibleRow(user, idValue) {
    const id = parseId(idValue);
    const row = findRow(id);
    if (!row) throw new AppError(404, 'Chamado não encontrado');
    if (!canViewTicket(user, row)) throw new AppError(403, 'Você não tem permissão para ver este chamado');
    return row;
  }

  function detail(row) {
    const comments = db
      .prepare(
        `SELECT c.id, c.text, c.created_at AS createdAt, u.name AS authorName
         FROM comments c JOIN users u ON u.id = c.user_id
         WHERE c.ticket_id = ? ORDER BY c.id`,
      )
      .all(row.id);
    const history = db
      .prepare(
        `SELECT h.id, h.action, h.from_status AS fromStatus, h.to_status AS toStatus,
                h.created_at AS createdAt, u.name AS userName
         FROM ticket_history h JOIN users u ON u.id = h.user_id
         WHERE h.ticket_id = ? ORDER BY h.id`,
      )
      .all(row.id);
    return { ...toTicket(row), comments, history };
  }

  // Muda o status seguindo a ordem Aberto -> Em andamento -> Concluído (RN08).
  // Também permite devolver Em andamento para Aberto.
  const applyTransition = db.transaction((user, row, toStatus, solution) => {
    const from = row.status;

    if (toStatus === 'Em andamento') {
      if (from !== 'Aberto') throw new AppError(409, 'Só um chamado Aberto pode ser assumido');
      // O WHERE garante que, se dois técnicos tentarem ao mesmo tempo, só o primeiro vence (RN09).
      const info = db
        .prepare(
          "UPDATE tickets SET status = 'Em andamento', assigned_to = ?, updated_at = ? WHERE id = ? AND status = 'Aberto' AND assigned_to IS NULL",
        )
        .run(user.id, now(), row.id);
      if (info.changes === 0) throw new AppError(409, 'Este chamado já foi assumido por outro técnico');
      addHistory(row.id, user.id, 'assumido', from, toStatus);
      return;
    }

    // Concluir e devolver exigem o chamado Em andamento (não dá para pular etapas).
    if (from !== 'Em andamento') {
      throw new AppError(409, 'O chamado precisa estar Em andamento para essa mudança');
    }
    // E só podem ser feitos pelo técnico responsável ou pelo administrador.
    if (user.role !== 'administrador' && row.assigned_to !== user.id) {
      throw new AppError(403, 'Somente o técnico responsável pode alterar este chamado');
    }

    if (toStatus === 'Concluído') {
      const text = validateText(solution, 'A solução', LIMITS.solution);
      db.prepare("UPDATE tickets SET status = 'Concluído', solution = ?, updated_at = ? WHERE id = ?").run(
        text,
        now(),
        row.id,
      );
      addHistory(row.id, user.id, 'concluido', from, toStatus);
      return;
    }

    // toStatus === 'Aberto': devolve o chamado para a fila
    db.prepare("UPDATE tickets SET status = 'Aberto', assigned_to = NULL, updated_at = ? WHERE id = ?").run(
      now(),
      row.id,
    );
    addHistory(row.id, user.id, 'devolvido', from, toStatus);
  });

  return {
    create(user, input) {
      const data = input ?? {};
      const title = validateText(data.title, 'O título', LIMITS.title);
      const description = validateText(data.description, 'A descrição', LIMITS.description);
      const category = validateOneOf(
        data.category,
        CATEGORIES,
        `Categoria inválida. Use: ${CATEGORIES.join(', ')}`,
      );
      const priority = validateOneOf(data.priority, PRIORITIES, 'Prioridade inválida. Use: Baixa, Média ou Alta');

      const create = db.transaction(() => {
        const stamp = now();
        const info = db
          .prepare(
            `INSERT INTO tickets (title, description, category, priority, status, requester_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'Aberto', ?, ?, ?)`,
          )
          .run(title, description, category, priority, user.id, stamp, stamp);
        const id = Number(info.lastInsertRowid);
        addHistory(id, user.id, 'aberto', null, 'Aberto');
        return id;
      });
      return detail(findRow(create()));
    },

    list(user, filters = {}) {
      const status = validateOptionalOneOf(filters.status, STATUSES, 'Status inválido');
      const priority = validateOptionalOneOf(filters.priority, PRIORITIES, 'Prioridade inválida');
      const vis = visibilityClause(user);
      const where = [vis.sql];
      const params = [...vis.params];
      if (status) {
        where.push('t.status = ?');
        params.push(status);
      }
      if (priority) {
        where.push('t.priority = ?');
        params.push(priority);
      }
      return db
        .prepare(`${BASE_SELECT} WHERE ${where.join(' AND ')} ORDER BY t.id DESC`)
        .all(...params)
        .map(toTicket);
    },

    get(user, idValue) {
      return detail(getVisibleRow(user, idValue));
    },

    // Técnicos e administradores mudam o status (RN07).
    changeStatus(user, idValue, input) {
      if (user.role === 'solicitante') throw new AppError(403, 'Somente técnicos e administradores alteram o status');
      const id = parseId(idValue);
      const data = input ?? {};
      const toStatus = validateOneOf(data.status, STATUSES, `Status inválido. Use: ${STATUSES.join(', ')}`);
      const row = findRow(id);
      if (!row) throw new AppError(404, 'Chamado não encontrado');
      if (row.status === 'Concluído') throw new AppError(409, 'Chamado concluído não pode ser alterado');
      applyTransition(user, row, toStatus, data.solution);
      return detail(findRow(id));
    },

    addComment(user, idValue, input) {
      const row = getVisibleRow(user, idValue);
      if (row.status === 'Concluído') throw new AppError(409, 'Chamado concluído não aceita novos comentários');
      const text = validateText(input?.text, 'O comentário', LIMITS.comment);
      const stamp = now();
      const info = db
        .prepare('INSERT INTO comments (ticket_id, user_id, text, created_at) VALUES (?, ?, ?, ?)')
        .run(row.id, user.id, text, stamp);
      return { id: Number(info.lastInsertRowid), text, authorName: user.name, createdAt: stamp };
    },
  };
}
