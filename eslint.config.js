import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Selectors shared by several blocks. no-restricted-syntax is replaced, not merged, when a later
// block sets it again, so each block spreads the lists it needs.

// Shared sheet content is untrusted, so nothing may write markup into the page.
const noRawHtml = [
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: 'Shared sheet content is untrusted; render it as text',
  },
  {
    selector: "AssignmentExpression[left.type='MemberExpression'][left.property.name=/^(innerHTML|outerHTML)$/]",
    message: 'Do not assign to innerHTML or outerHTML; shared sheet content is untrusted, so render it as text',
  },
  {
    selector: "CallExpression[callee.object.name='document'][callee.property.name=/^write(ln)?$/]",
    message: 'Do not use document.write; shared sheet content is untrusted, so render it as text',
  },
]

// Node ESM does not resolve extensionless paths, so relative specifiers must end in .js.
const relativeNeedsJs = ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].map(
  (node) => ({
    selector: `${node}[source.value=/^\\./]:not(${node}[source.value=/\\.js$/])`,
    message: 'Relative imports and exports in core, server and api must end in .js (Node ESM does not resolve extensionless paths)',
  }),
)

const coreMessage = 'core is pure: it imports nothing from the other layers'
const webMessage = 'web must not reach into the server or use server-only packages and Node modules'
const serverMessage = 'server and api must not import from the web layer or from React'

const bannedFromCore = [
  { group: ['**/server/**', '**/web/**', '**/api/**'], message: coreMessage },
  { group: ['react', 'react-dom', 'react/*', 'react-dom/*', 'hono', 'hono/*', 'postgres'], message: coreMessage },
]

export default defineConfig([
  // Build output, dependencies, deployment state and local-only files are never linted.
  globalIgnores(['dist/', 'node_modules/', '.vercel/', 'coverage/', '**/*.local']),

  // Base rules: ESLint recommended, then typescript-eslint recommended (non-type-checked, so it stays fast).
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
    rules: {
      // The project uses verbatimModuleSyntax, so type-only imports must say so.
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },

  // Environment globals: the browser for the web layer, Node for everything that runs on the server.
  { files: ['src/web/**'], languageOptions: { globals: globals.browser } },
  {
    files: ['src/core/**', 'src/server/**', 'api/**', 'vite.config.ts', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },

  // Nothing may inject raw HTML, evaluate strings as code or write to the document directly.
  {
    files: ['**/*.{ts,tsx,js}'],
    rules: {
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-implied-eval': 'error',
      'no-restricted-syntax': ['error', ...noRawHtml],
    },
  },

  // Extension rule: Node ESM needs explicit .js on relative specifiers. src/web is exempt because Vite resolves it.
  {
    files: ['src/core/**', 'src/server/**', 'api/**'],
    rules: { 'no-restricted-syntax': ['error', ...noRawHtml, ...relativeNeedsJs] },
  },

  // Layer boundary, core: only zod and files inside core. Node modules and vitest are for tests only (next block).
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...bannedFromCore,
            { group: ['node:*', 'vitest', 'vitest/*'], message: `${coreMessage}; node and vitest imports belong in *.test.ts only` },
          ],
        },
      ],
    },
  },
  {
    files: ['src/core/**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: bannedFromCore }] },
  },

  // Layer boundary, web: it may use core but never the server, the database driver or Node modules.
  {
    files: ['src/web/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/server/**', '**/api/**', 'hono', 'hono/*', 'postgres'], message: webMessage },
            { group: ['node:*'], message: webMessage },
          ],
        },
      ],
    },
  },

  // Layer boundary, server and api: no web code and no React.
  {
    files: ['src/server/**', 'api/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/web/**', 'react', 'react-dom', 'react/*', 'react-dom/*'], message: serverMessage }] },
      ],
    },
  },
])
