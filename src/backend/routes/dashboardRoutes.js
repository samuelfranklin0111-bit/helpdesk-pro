import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

export function dashboardRoutes(controller) {
  const router = Router();
  router.get('/', requireAuth, controller.dashboard);
  return router;
}
