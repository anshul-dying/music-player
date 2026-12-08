/**
 * Shared ESLint enforcement rules for applications consuming `@mp/dying`.
 * Prevents design-system bypasses (raw HTML form/button elements, inline styles,
 * arbitrary Tailwind hex classes, and competing UI libraries).
 */
export function createDyingEnforcementConfig({
  files = ["src/**/*.{ts,tsx}"],
  ignores = ["src/app/dying/**", "**/*.test.*", "**/*.spec.*"],
} = {}) {
  return {
    files,
    ignores,
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXElement[openingElement.name.name='button']",
          message:
            "Strict Dying Enforcement: Do not use raw <button>. Use Button or IconButton from @mp/dying.",
        },
        {
          selector: "JSXElement[openingElement.name.name='input']",
          message:
            "Strict Dying Enforcement: Do not use raw <input>. Use Input from @mp/dying.",
        },
        {
          selector: "JSXElement[openingElement.name.name='textarea']",
          message:
            "Strict Dying Enforcement: Do not use raw <textarea>. Use Textarea from @mp/dying.",
        },
        {
          selector: "JSXElement[openingElement.name.name='select']",
          message:
            "Strict Dying Enforcement: Do not use raw <select>. Use Select from @mp/dying.",
        },
        {
          selector: "JSXAttribute[name.name='style']",
          message:
            "Strict Dying Enforcement: Inline styles are prohibited in application code. Use @mp/dying design tokens or components.",
        },
        {
          selector:
            "JSXAttribute[name.name='className'][value.value=/#[0-9a-fA-F]{3,8}/]",
          message:
            "Strict Dying Enforcement: Arbitrary hex classes (e.g. bg-[#...], text-[#...]) are prohibited. Use semantic tokens (bg-surface, text-text-primary, border-border-subtle).",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@mui/material",
              message: "Competing UI libraries are prohibited. Use @mp/dying.",
            },
            {
              name: "antd",
              message: "Competing UI libraries are prohibited. Use @mp/dying.",
            },
            {
              name: "@chakra-ui/react",
              message: "Competing UI libraries are prohibited. Use @mp/dying.",
            },
            {
              name: "@mantine/core",
              message: "Competing UI libraries are prohibited. Use @mp/dying.",
            },
            {
              name: "bootstrap",
              message: "Competing UI libraries are prohibited. Use @mp/dying.",
            },
          ],
        },
      ],
    },
  };
}
