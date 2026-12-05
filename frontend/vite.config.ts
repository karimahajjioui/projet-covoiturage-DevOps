import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: { "/api/users": { target: "http://localhost:3001", rewrite: (p) => p.replace(/^\/api\/users/, "") } },
  },
});
