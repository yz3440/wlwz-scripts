import { createRoot } from "react-dom/client"
import { initTheme } from "@/stores/theme-store"
import { App } from "./App"
import "./styles.css"

initTheme()

const rootEl = document.getElementById("root")
if (rootEl) {
  createRoot(rootEl).render(<App />)
}
