import { PRIORITIES, STATUSES } from '../../shared/constants.js';
import { validateOptionalOneOf } from '../../shared/validation.js';
import { visibilityClause } from './visibility.js';

export function createDashboardService(db) {
  return {
    // Totais por status e por prioridade, só dos chamados que o usuário pode ver.
    summary(user, filters = {}) {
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
      const rows = db
        .prepare(
          `SELECT t.status, t.priority, COUNT(*) AS n FROM tickets t
           WHERE ${where.join(' AND ')} GROUP BY t.status, t.priority`,
        )
        .all(...params);

      const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
      const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
      let total = 0;
      for (const r of rows) {
        byStatus[r.status] += r.n;
        byPriority[r.priority] += r.n;
        total += r.n;
      }
      return { total, byStatus, byPriority };
    },
  };
}
