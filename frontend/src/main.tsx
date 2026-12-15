import "@fontsource-variable/geist";
import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/anybody/standard-italic.css";
import "./styles/index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
