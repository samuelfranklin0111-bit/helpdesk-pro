import { AppError } from '../../shared/errors.js';

export function apiNotFound(_req, res) {
  res.status(404).json({ error: 'Rota não encontrada' });
}

// Erros esperados viram respostas claras. Erros inesperados viram 500 sem detalhes internos (RNF05).
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Pedido grande demais' });
  console.error(err);
  return res.status(500).json({ error: 'Erro interno do servidor' });
}
