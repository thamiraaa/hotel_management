import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const pages = ["index", "login", "register", "rooms", "booking", "customer-dashboard", "admin-dashboard"];
const frontendDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  envDir: resolve(frontendDir, ".."),
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:4000",
      "/socket.io": { target: "http://127.0.0.1:4000", ws: true },
    },
  },
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((page) => [
        page,
        resolve(frontendDir, page === "index" ? "index.html" : `${page}.html`),
      ])),
    },
  },
});
