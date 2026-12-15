import globals from 'globals';
export default [
  { ignores: ['dist/**', 'public/**', 'node_modules/**'] },
  {
    files: ['src/app/legacy.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser, adhan: 'readonly' } },
    rules: { 'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none', varsIgnorePattern: '^_' }], 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-unreachable': 'error' },
  },
];
