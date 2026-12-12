import js from '@eslint/js'
import ts from 'typescript-eslint'

export default [
  { ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**'] },
  ...ts.configs.recommended.map((rule) => ({ ...rule, files: ['**/*.ts'] })),
  {
    files: ['**/*.ts'],
    rules: {
      ...js.configs.recommended.rules,
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'no-redeclare': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
]
