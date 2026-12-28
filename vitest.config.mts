import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    globals: true,
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: 'coverage',
      include: [
        'src/main/library.ts',
        'src/main/oui.ts',
        'src/main/ports.ts',
        'src/main/scan-outcome.ts',
        'src/main/scanner.ts',
        'src/main/scheduler.ts',
        'src/main/security.ts',
        'src/main/store.ts',
        'src/main/updates.ts',
        'src/main/version.ts',
        'src/main/wol.ts',
        'src/shared/ip.ts',
        'src/shared/notifications.ts',
        'src/shared/schemas.ts',
        'src/renderer/src/lib/export.ts',
        'src/renderer/src/lib/format.ts',
        'src/renderer/src/lib/scanFormStorage.ts'
      ],
      exclude: ['**/*.d.ts'],
      thresholds: {
        lines: 82,
        functions: 78,
        statements: 80,
        branches: 70
      }
    }
  }
})
