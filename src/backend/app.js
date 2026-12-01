import express from 'express';
import { fileURLToPath } from 'node:url';
import { createAuthService } from './services/authService.js';
import { createUserService } from './services/userService.js';
import { createTicketService } from './services/ticketService.js';
import { createDashboardService } from './services/dashboardService.js';
import { createAuthController } from './controllers/authController.js';
import { createUserController } from './controllers/userController.js';
import { createTicketController } from './controllers/ticketController.js';
import { authRoutes } from './routes/authRoutes.js';
import { userRoutes } from './routes/userRoutes.js';
import { ticketRoutes } from './routes/ticketRoutes.js';
import { dashboardRoutes } from './routes/dashboardRoutes.js';
import { loadUser } from './middleware/auth.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';

const frontendDir = fileURLToPath(new URL('../frontend', import.meta.url));

// Monta a aplicação Express a partir de um banco já aberto.
// Separar isto de server.js permite testar a API sem abrir uma porta de rede.
export function createApp({ db }) {
  const authService = createAuthService(db);
  const userService = createUserService(db);
  const ticketService = createTicketService(db);
  const dashboardService = createDashboardService(db);

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:",
    );
    next();
  });
  app.use(express.json({ limit: '20kb' }));
  app.use('/api', loadUser(authService));

  app.use('/api/auth', authRoutes(createAuthController(authService)));
  app.use('/api/users', userRoutes(createUserController(userService)));
  const ticketController = createTicketController(ticketService, dashboardService);
  app.use('/api/tickets', ticketRoutes(ticketController));
  app.use('/api/dashboard', dashboardRoutes(ticketController));
  app.use('/api', apiNotFound);

  app.use(express.static(frontendDir));
  app.use(errorHandler);
  return app;
}
