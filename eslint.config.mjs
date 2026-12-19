import parser from '@typescript-eslint/parser'

export default [
  { ignores: ['dist/**', 'public/**', '**/data/**', 'coverage/**'] },
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    languageOptions: { parser },
    rules: {
      'no-constant-binary-expression': 'error',
      'no-duplicate-case': 'error',
      'no-dupe-keys': 'error',
      'no-fallthrough': 'error',
      'no-unreachable': 'error',
      'no-unsafe-finally': 'error',
      'no-debugger': 'error',
      'use-isnan': 'error',
    },
  },
]
