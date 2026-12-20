import js from '@eslint/js';
import { configs as n8nCommunityNodes } from '@n8n/eslint-plugin-community-nodes';
import tseslint from 'typescript-eslint';

/** TypeScript's recommended rules, and n8n's own community-node rules (what n8n's verification runs). */
export default [
  { ignores: ['dist/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['credentials/**/*.ts', 'nodes/**/*.ts'],
    plugins: n8nCommunityNodes.recommended.plugins,
    rules: n8nCommunityNodes.recommended.rules,
  },
];
