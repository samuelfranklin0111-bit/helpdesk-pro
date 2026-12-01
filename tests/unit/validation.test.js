import { describe, it, expect } from 'vitest';
import { CATEGORIES, LIMITS, PRIORITIES, STATUSES } from '../../src/shared/constants.js';
import {
  parseId,
  validateEmail,
  validateOneOf,
  validateOptionalOneOf,
  validatePassword,
  validateText,
} from '../../src/shared/validation.js';
import { thrown } from './helpers/stubDb.js';

const str = (n) => 'a'.repeat(n);

// Análise de Valor Limite (BVA): logo abaixo do mínimo, o mínimo, logo abaixo do máximo, o máximo e logo acima.
const limitCases = (min, max) => [
  [min - 1, false],
  [min, true],
  [max - 1, true],
  [max, true],
  [max + 1, false],
];

describe('validateText: valores limite (BVA)', () => {
  const campos = [
    ['título (RN01)', 'O título', LIMITS.title],
    ['descrição (RN01)', 'A descrição', LIMITS.description],
    ['solução (RN10)', 'A solução', LIMITS.solution],
    ['comentário (RN15)', 'O comentário', LIMITS.comment],
    ['nome', 'O nome', LIMITS.name],
  ];
  for (const [nome, label, limits] of campos) {
    describe(nome, () => {
      it.each(limitCases(limits.min, limits.max))('com %i caracteres: aceito = %s', (len, aceito) => {
        const err = thrown(() => validateText(str(len), label, limits));
        if (aceito) expect(err).toBeNull();
        else expect(err.status).toBe(400);
      });
    });
  }

  it('devolve o texto sem espaços nas pontas', () => {
    expect(validateText('  abc  ', 'O título', LIMITS.title)).toBe('abc');
  });

  it('texto só com espaços conta como vazio', () => {
    expect(thrown(() => validateText('     ', 'O título', LIMITS.title)).status).toBe(400);
  });

  it.each([undefined, null, 123, {}, []])('recusa valor que não é texto: %j', (valor) => {
    expect(thrown(() => validateText(valor, 'O título', LIMITS.title)).status).toBe(400);
  });

  it('mensagem de campo vazio', () => {
    expect(thrown(() => validateText('', 'O título', LIMITS.title)).message).toBe('O título é obrigatório');
  });

  it('mensagem de texto curto demais', () => {
    expect(thrown(() => validateText('curta', 'A descrição', LIMITS.description)).message).toBe(
      'A descrição deve ter pelo menos 10 caracteres',
    );
  });

  it('mensagem de texto longo demais', () => {
    expect(thrown(() => validateText(str(101), 'O título', LIMITS.title)).message).toBe(
      'O título deve ter no máximo 100 caracteres',
    );
  });
});

describe('validateEmail: partição de equivalência (EP)', () => {
  it('válido: normaliza para minúsculas e sem espaços', () => {
    expect(validateEmail('  Ana@Exemplo.COM ')).toBe('ana@exemplo.com');
  });

  it.each(['anaexemplo.com', 'ana@exemplo', '@exemplo.com', 'a na@exemplo.com', 'ana@', 'ana@@x.com'])(
    'inválido (formato): %s',
    (email) => {
      expect(thrown(() => validateEmail(email)).status).toBe(400);
    },
  );

  it.each(['', '   ', undefined, null, 42])('inválido (vazio ou não é texto): %j', (email) => {
    const err = thrown(() => validateEmail(email));
    expect(err.status).toBe(400);
    expect(err.message).toBe('O e-mail é obrigatório');
  });

  it('limite de 254 caracteres: 254 aceito, 255 recusado', () => {
    expect(thrown(() => validateEmail(`${str(248)}@x.com`))).toBeNull();
    expect(thrown(() => validateEmail(`${str(249)}@x.com`)).status).toBe(400);
  });
});

describe('validatePassword (RN14)', () => {
  const comLetraENumero = (len) => `a1${'x'.repeat(len - 2)}`;

  it.each(limitCases(LIMITS.password.min, LIMITS.password.max))(
    'com %i caracteres (letra e número): aceito = %s',
    (len, aceito) => {
      const err = thrown(() => validatePassword(comLetraENumero(len)));
      if (aceito) expect(err).toBeNull();
      else expect(err.status).toBe(400);
    },
  );

  it('recusa senha só com letras', () => {
    const err = thrown(() => validatePassword('senhasenha'));
    expect(err.status).toBe(400);
    expect(err.message).toBe('A senha deve ter pelo menos uma letra e um número');
  });

  it('recusa senha só com números', () => {
    expect(thrown(() => validatePassword('12345678')).status).toBe(400);
  });

  it('aceita letra com acento', () => {
    expect(thrown(() => validatePassword('ação1234'))).toBeNull();
  });

  it.each(['', undefined, null, 12345678])('recusa senha vazia ou que não é texto: %j', (senha) => {
    expect(thrown(() => validatePassword(senha)).message).toBe('A senha é obrigatória');
  });

  it('devolve a senha exatamente como veio, sem cortar espaços', () => {
    expect(validatePassword(' abc12345 ')).toBe(' abc12345 ');
  });
});

describe('validateOneOf: prioridade, categoria e status (RN02, RN03, RN08)', () => {
  it.each(PRIORITIES)('prioridade válida: %s', (p) => {
    expect(validateOneOf(p, PRIORITIES, 'Prioridade inválida')).toBe(p);
  });

  it.each(['Urgente', '', undefined, null, 'alta', 'Media', 3])('prioridade inválida: %j', (p) => {
    const err = thrown(() => validateOneOf(p, PRIORITIES, 'Prioridade inválida'));
    expect(err.status).toBe(400);
    expect(err.message).toBe('Prioridade inválida');
  });

  it.each(CATEGORIES)('categoria válida: %s', (c) => {
    expect(validateOneOf(c, CATEGORIES, 'Categoria inválida')).toBe(c);
  });

  it.each(['Impressora', '', undefined])('categoria inválida: %j', (c) => {
    expect(thrown(() => validateOneOf(c, CATEGORIES, 'Categoria inválida')).status).toBe(400);
  });

  it.each(STATUSES)('status válido: %s', (s) => {
    expect(validateOneOf(s, STATUSES, 'Status inválido')).toBe(s);
  });

  it('status inexistente é recusado', () => {
    expect(thrown(() => validateOneOf('Pausado', STATUSES, 'Status inválido')).status).toBe(400);
  });
});

describe('validateOptionalOneOf: filtros (RF10)', () => {
  it.each([undefined, null, ''])('sem filtro (%j) devolve undefined', (valor) => {
    expect(validateOptionalOneOf(valor, STATUSES, 'Status inválido')).toBeUndefined();
  });

  it('filtro válido é devolvido', () => {
    expect(validateOptionalOneOf('Aberto', STATUSES, 'Status inválido')).toBe('Aberto');
  });

  it('filtro preenchido e inválido é recusado', () => {
    expect(thrown(() => validateOptionalOneOf('Pausado', STATUSES, 'Status inválido')).status).toBe(400);
  });
});

describe('parseId', () => {
  it.each([['1', 1], [7, 7], ['42', 42]])('aceita %j', (entrada, esperado) => {
    expect(parseId(entrada)).toBe(esperado);
  });

  it.each(['abc', '', 0, -1, 1.5, '1.5', undefined, null, NaN])('recusa %j', (entrada) => {
    const err = thrown(() => parseId(entrada));
    expect(err.status).toBe(400);
    expect(err.message).toBe('Identificador inválido');
  });
});
