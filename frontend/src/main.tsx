
  import { createRoot } from "react-dom/client";
  import App from "./app/App.tsx";
  import { initTheme } from "./app/components/ThemeToggle";
  import "./styles/index.css";

  initTheme();
  createRoot(document.getElementById("root")!).render(<App />);
  