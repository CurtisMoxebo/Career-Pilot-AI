import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['src/**/*.integration.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      include: ['src/**/*.ts'],
      exclude: [
        'prisma/generated/**',
        'src/testing/**',
        'src/**/*.test.ts',
        'src/**/*.integration.test.ts',
        'src/**/*.interface.ts',
        'src/**/*.d.ts',
        'src/**/index.ts',
        'src/index.ts',
      ],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 75,
      },
    },
  },
});
