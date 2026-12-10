const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  { ignores: ["node_modules/**", ".vercel/**"] },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: { globals: globals.node, sourceType: "commonjs" },
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }],
    },
  },
  {
    files: ["public/*.js"],
    languageOptions: {
      globals: {
        ...globals.browser,
        module: "readonly",
        Engine: "readonly",
        MissionValidation: "readonly",
        Mission: "readonly",
        L: "readonly",
      },
      sourceType: "script",
    },
  },
  {
    files: ["scripts/browser-check.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["public/cloud.js"],
    languageOptions: { sourceType: "module" },
  },
];
