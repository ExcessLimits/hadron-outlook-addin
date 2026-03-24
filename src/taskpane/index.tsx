import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// Office.js initializes asynchronously — wait for it before rendering
Office.onReady(() => {
  const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
  root.render(<App />);
});
