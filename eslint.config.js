// eslint.config.js
import js from "@eslint/js";
import pluginReact from "eslint-plugin-react";
import pluginImport from "eslint-plugin-import";

export default [
  { ignores: ["**/dist/**", "**/node_modules/**"] },
  js.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { project: false }
    },
    plugins: { react: pluginReact, import: pluginImport },
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "import/order": ["warn", { "newlines-between": "always" }],
      "react/jsx-uses-react": "off",
      "react/react-in-jsx-scope": "off"
    },
    settings: { react: { version: "detect" } }
  }
];
