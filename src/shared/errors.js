// Erro com código HTTP. Mensagens são seguras para mostrar ao usuário.
export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
