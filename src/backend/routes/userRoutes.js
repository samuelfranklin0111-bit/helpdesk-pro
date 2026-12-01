import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';

// Somente o administrador gerencia usuários (RF04).
export function userRoutes(controller) {
  const router = Router();
  router.use(requireRole('administrador'));
  router.get('/', controller.list);
  router.patch('/:id/role', controller.changeRole);
  return router;
}
