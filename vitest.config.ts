import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/shared', 'apps/api', 'apps/web'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      include: [
        'packages/shared/src/**/*.ts',
        'apps/api/src/**/*.ts',
        'apps/web/src/**/*.{ts,tsx}',
      ],
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/coverage/**',
        '**/prisma/generated/**',
        '**/src/testing/**',
        '**/*.d.ts',
        '**/*.test.ts',
        '**/*.integration.test.ts',
        '**/*.test.tsx',
        '**/*.interface.ts',
        '**/src/**/index.ts',
        '**/src/index.ts',
        '**/src/main.tsx',
        '**/vitest.config.ts',
        '**/vite.config.ts',
      ],
    },
  },
});
