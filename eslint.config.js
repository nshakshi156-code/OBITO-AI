const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { files: ['backend/scripts/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: { __dirname: 'readonly' } } },
  {
    ignores: ['dist/*', '.expo/*'],
  },
  {
    files: [
      'components/companion/Companion3DRenderer.tsx',
      'components/animations/LoginGuardian.tsx',
    ],
    rules: {
      'react/no-unknown-property': 'off',
    },
  },
]);
