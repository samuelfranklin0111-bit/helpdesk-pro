// Valores fixos do sistema. Vêm das regras de negócio (RN01 a RN15).
export const ROLES = ['solicitante', 'tecnico', 'administrador'];
export const PRIORITIES = ['Baixa', 'Média', 'Alta'];
export const CATEGORIES = ['Hardware', 'Software', 'Rede', 'Acesso e conta', 'Outros'];
export const STATUSES = ['Aberto', 'Em andamento', 'Concluído'];

// Limites de tamanho (contagem de caracteres)
export const LIMITS = {
  name: { min: 1, max: 80 },
  title: { min: 1, max: 100 },
  description: { min: 10, max: 1000 },
  solution: { min: 10, max: 1000 },
  comment: { min: 1, max: 500 },
  password: { min: 8, max: 64 },
  emailMax: 254,
};
