import type { Preview } from "@storybook/react-vite";
import React, { useEffect } from "react";
import { ThemeProvider, useTheme, type Theme } from "../src/tokens/ThemeProvider";
import "../theme.css";

function ThemeSync({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  const { setTheme } = useTheme();
  useEffect(() => {
    setTheme(theme);
  }, [theme, setTheme]);
  return (
    <div className="min-h-screen bg-canvas p-6 text-text-primary antialiased">
      {children}
    </div>
  );
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Dying Design System theme",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: [
          { value: "dark", title: "Dark (Graphite)" },
          { value: "oled", title: "OLED (Pure Black)" },
          { value: "light", title: "Light" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "dark",
  },
  decorators: [
    (Story, context) => {
      const theme = (context.globals.theme as Theme) || "dark";
      return (
        <ThemeProvider defaultTheme={theme}>
          <ThemeSync theme={theme}>
            <Story />
          </ThemeSync>
        </ThemeProvider>
      );
    },
  ],
};

export default preview;
