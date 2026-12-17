import React from "react";
import { createRoot } from "react-dom/client";
import App from "../code";
import "./index.css";
import { ezReady } from "./three/ezShapes";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}

// The tree grower (ez-tree) and the trees grown on earlier visits load meanwhile: the 3D view
// grows its real trees once they're in (the hand-built ones stand in till then).
void ezReady.catch(() => {});

createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
