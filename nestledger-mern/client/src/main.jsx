import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/dm-sans";

import App from "./App.jsx";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/playfair-display/index.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import "./styles/global.css";
import "./styles/market.css";
import "./styles/scenes.css";
import "./styles/theme.css";
import "./styles/experience.css";
import "./styles/maps.css";
import "./styles/trial.css";
import "./styles/smart.css";
document.documentElement.dataset.theme =
  localStorage.getItem("nestTheme") ||
  (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
