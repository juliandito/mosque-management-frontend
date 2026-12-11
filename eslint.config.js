import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import eslintConfigPrettier from 'eslint-config-prettier'
import { defineConfig, globalIgnores } from 'eslint/config'

// Layering rules (see AGENTS.md): Page -> hook -> service/store -> api-client -> api.ts.
const httpLayer = ['axios', '@/services/api', '@/services/api-client', '@/services/session']

export default defineConfig([
  globalIgnores(['dist', '.test-dist', 'reference', 'playwright-report', 'test-results']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['src/pages/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}', 'src/layouts/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: httpLayer.map((name) => ({
            name,
            message: 'UI code reaches the API through services/stores only.',
          })),
        },
      ],
    },
  },
  {
    files: ['src/services/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['react', 'react-dom', 'zustand'].map((name) => ({
            name,
            message: 'Services stay framework-free.',
          })),
          patterns: [
            {
              group: ['@/store/*', '@/components/*', '@/pages/*', '@/layouts/*', '@/hooks/*'],
              message: 'Services must not depend on UI or stores.',
            },
          ],
        },
      ],
    },
  },
  eslintConfigPrettier,
])
