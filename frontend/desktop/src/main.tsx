import React from "react";
import ReactDOM from "react-dom/client";
import { ThemeProvider } from "@mp/dying";
import App from "./App";
import "./app.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="dark" storageKey="ganegan-desktop-theme">
      <App />
    </ThemeProvider>
  </React.StrictMode>,
);