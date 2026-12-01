export function createTicketController(ticketService, dashboardService) {
  return {
    create(req, res) {
      res.status(201).json({ ticket: ticketService.create(req.user, req.body) });
    },
    list(req, res) {
      res.json({ tickets: ticketService.list(req.user, req.query) });
    },
    get(req, res) {
      res.json({ ticket: ticketService.get(req.user, req.params.id) });
    },
    // Assumir um chamado é mudar o status para Em andamento.
    assume(req, res) {
      res.json({ ticket: ticketService.changeStatus(req.user, req.params.id, { status: 'Em andamento' }) });
    },
    changeStatus(req, res) {
      res.json({ ticket: ticketService.changeStatus(req.user, req.params.id, req.body) });
    },
    addComment(req, res) {
      res.status(201).json({ comment: ticketService.addComment(req.user, req.params.id, req.body) });
    },
    dashboard(req, res) {
      res.json(dashboardService.summary(req.user, req.query));
    },
  };
}
