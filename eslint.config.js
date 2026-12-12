import js from '@eslint/js'
import ts from 'typescript-eslint'
export default [
  ...ts.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx', 'tools/*.mjs'],
    rules: {
      ...js.configs.recommended.rules,
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'error',
    },
  },
  { ignores: ['dist/**', 'node_modules/**', 'test-results/**', '.cache/**'] },
]
