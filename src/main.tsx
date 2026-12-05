import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./design-system"; // tokens, base styles, Inter font
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
