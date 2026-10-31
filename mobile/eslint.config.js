// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/'],
  },
  {
    rules: {
      // big.js is an `export =` module; the default import is the documented form.
      'import/no-named-as-default': 'off',
    },
  },
]);
