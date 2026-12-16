import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' }, define: { __DATA_V__: '"test"', __BUILT__: '"2026-12-16"' } });
