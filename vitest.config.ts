import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'packages/sdk/tests/**/*.test.ts',
      'apps/api/tests/**/*.test.ts',
    ],
  },
});
