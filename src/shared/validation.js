import { AppError } from './errors.js';
import { LIMITS } from './constants.js';

// Valida um texto com tamanho mínimo e máximo. Devolve o texto sem espaços nas pontas.
export function validateText(value, label, { min, max }) {
  if (typeof value !== 'string') throw new AppError(400, `${label} é obrigatório`);
  const text = value.trim();
  if (text.length < min) {
    throw new AppError(
      400,
      min === 1 ? `${label} é obrigatório` : `${label} deve ter pelo menos ${min} caracteres`,
    );
  }
  if (text.length > max) throw new AppError(400, `${label} deve ter no máximo ${max} caracteres`);
  return text;
}

export function validateEmail(value) {
  if (typeof value !== 'string' || value.trim() === '') throw new AppError(400, 'O e-mail é obrigatório');
  const email = value.trim().toLowerCase();
  const formatOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!formatOk || email.length > LIMITS.emailMax) throw new AppError(400, 'Informe um e-mail válido');
  return email;
}

// Senha: 8 a 64 caracteres, com pelo menos uma letra e um número (RN14).
export function validatePassword(value) {
  if (typeof value !== 'string' || value === '') throw new AppError(400, 'A senha é obrigatória');
  const { min, max } = LIMITS.password;
  if (value.length < min) throw new AppError(400, `A senha deve ter pelo menos ${min} caracteres`);
  if (value.length > max) throw new AppError(400, `A senha deve ter no máximo ${max} caracteres`);
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) {
    throw new AppError(400, 'A senha deve ter pelo menos uma letra e um número');
  }
  return value;
}

// O valor precisa estar na lista de opções permitidas.
export function validateOneOf(value, options, message) {
  if (typeof value !== 'string' || !options.includes(value)) throw new AppError(400, message);
  return value;
}

// Filtro opcional: vazio significa "sem filtro"; valor preenchido precisa ser válido.
export function validateOptionalOneOf(value, options, message) {
  if (value === undefined || value === null || value === '') return undefined;
  return validateOneOf(value, options, message);
}

export function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Identificador inválido');
  return id;
}
