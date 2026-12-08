import tseslint from "typescript-eslint";
import { createDyingEnforcementConfig } from "@mp/dying/eslint-preset";

export default tseslint.config(
  {
    ignores: [".output/**", ".wxt/**", "node_modules/**", "dist/**"],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "max-lines": ["error", { max: 300, skipBlankLines: false, skipComments: false }],
    },
  },
  createDyingEnforcementConfig({
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.*", "**/*.spec.*"],
  })
);
