import { vi } from 'vitest';

// Banco de dados falso (stub), sem SQLite. Cada função devolve o que o teste mandar,
// e os "spies" (vi.fn) guardam as chamadas para o teste conferir o que o serviço pediu ao banco.
export function makeStubDb({
  get = () => undefined,
  all = () => [],
  run = () => ({ changes: 1, lastInsertRowid: 1 }),
} = {}) {
  const getSpy = vi.fn(get);
  const allSpy = vi.fn(all);
  const runSpy = vi.fn(run);
  return {
    get: getSpy,
    all: allSpy,
    run: runSpy,
    prepare: vi.fn((sql) => ({
      get: (...params) => getSpy(sql, params),
      all: (...params) => allSpy(sql, params),
      run: (...params) => runSpy(sql, params),
    })),
    transaction: (fn) => (...args) => fn(...args),
  };
}

// Chamadas de escrita (run) cujo SQL contém o texto indicado. Cada item é [sql, parametros].
export const runsWith = (db, text) => db.run.mock.calls.filter(([sql]) => sql.includes(text));

// Devolve o erro lançado por uma função (ou null se ela não lançar nada).
export const thrown = (fn) => {
  try {
    fn();
  } catch (err) {
    return err;
  }
  return null;
};
