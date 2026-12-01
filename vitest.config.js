import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.js', 'tests/integration/**/*.test.js'],
    coverage: {
      provider: 'v8',
      // Cobertura medida só nos serviços de negócio centrais (exigência do professor: 70% das linhas).
      include: ['src/backend/services/**/*.js', 'src/shared/validation.js'],
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 70 },
    },
  },
});
