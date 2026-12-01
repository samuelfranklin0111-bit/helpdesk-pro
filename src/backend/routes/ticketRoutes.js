import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

export function ticketRoutes(controller) {
  const router = Router();
  router.use(requireAuth);
  router.post('/', controller.create);
  router.get('/', controller.list);
  router.get('/:id', controller.get);
  router.post('/:id/assume', controller.assume);
  router.patch('/:id/status', controller.changeStatus);
  router.post('/:id/comments', controller.addComment);
  return router;
}
