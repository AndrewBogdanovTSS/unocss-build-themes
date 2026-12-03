// @ts-check
import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  {
    ignores: ['**/dist'],
  },
  {
    files: ['**/*.{js,mjs,ts}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      // Formatting: 2-space indent, single quotes, no semicolons, `}` and
      // `else` on separate lines, trailing commas in multiline lists.
      stylistic.configs.customize(),
    ],
    languageOptions: {
      // Node built-ins such as `process` and `Buffer` are imported from
      // `node:*` modules (see `no-restricted-globals`), so no globals preset
      // is needed.
      globals: {
        console: 'readonly',
      },
    },
    rules: {
      // Braces only around bodies that span several lines, and the same for
      // every branch of an `if`. A braceless body goes on its own line.
      'curly': ['error', 'multi-or-nest', 'consistent'],
      '@stylistic/nonblock-statement-body-position': ['error', 'below'],
      '@stylistic/generator-star-spacing': ['error', { before: false, after: true }],
      '@stylistic/yield-star-spacing': ['error', { before: false, after: true }],

      'eqeqeq': ['error', 'smart'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-template-curly-in-string': 'error',
      'no-restricted-globals': [
        'error',
        { name: 'process', message: 'Import it from `node:process`.' },
        { name: 'Buffer', message: 'Import it from `node:buffer`.' },
      ],
      'no-var': 'error',
      'object-shorthand': ['error', 'always', { avoidQuotes: true }],
      'prefer-const': ['error', { destructuring: 'all' }],
      'prefer-template': 'error',
      'sort-imports': ['error', { ignoreCase: true, ignoreDeclarationSort: true }],

      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'separate-type-imports' }],
      '@typescript-eslint/method-signature-style': ['error', 'property'],
      // `UnoGenerator<any>` accepts a generator of any theme.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
)
