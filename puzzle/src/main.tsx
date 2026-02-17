// puzzle/src/main.tsx
import React from "react";
import ReactDOM from "react-dom/client";
import PuzzleController from "./components/PuzzleController";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PuzzleController />
  </React.StrictMode>
);
