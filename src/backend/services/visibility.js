// Quem pode ver qual chamado (RN05 e RN06).
//  - Solicitante: só os próprios chamados.
//  - Técnico: chamados Abertos, os atribuídos a ele e os que ele mesmo abriu.
//  - Administrador: todos.
export function visibilityClause(user) {
  if (user.role === 'administrador') return { sql: '1 = 1', params: [] };
  if (user.role === 'tecnico') {
    return { sql: "(t.status = 'Aberto' OR t.assigned_to = ? OR t.requester_id = ?)", params: [user.id, user.id] };
  }
  return { sql: 't.requester_id = ?', params: [user.id] };
}

export function canViewTicket(user, ticket) {
  if (user.role === 'administrador') return true;
  if (ticket.requester_id === user.id) return true;
  if (user.role === 'tecnico') return ticket.status === 'Aberto' || ticket.assigned_to === user.id;
  return false;
}
