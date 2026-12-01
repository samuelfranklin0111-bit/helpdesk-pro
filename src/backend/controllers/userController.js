export function createUserController(userService) {
  return {
    list(_req, res) {
      res.json({ users: userService.list() });
    },
    changeRole(req, res) {
      res.json({ user: userService.changeRole(req.params.id, req.body?.role) });
    },
  };
}
