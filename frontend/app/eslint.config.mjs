import tseslint from "typescript-eslint";
import { createDyingEnforcementConfig } from "@mp/dying/eslint-preset";

export default tseslint.config(
  {
    ignores: [".next/**", "node_modules/**", "dist/**", "next-env.d.ts"],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "max-lines": ["error", { max: 300, skipBlankLines: false, skipComments: false }],
    },
  },
  // Strict Design System Enforcement for Application UI
  // Documented Boundaries: Applies strictly to application pages and components,
  // excluding the design-system documentation showcase (/dying) and test suites.
  createDyingEnforcementConfig({
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    ignores: ["src/app/dying/**", "**/*.test.*", "**/*.spec.*"],
  })
);
