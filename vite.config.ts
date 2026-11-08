/**
 * Vite plugins.
 *
 * tailwindcss() compiles utility classes from app.css; reactRouter() provides
 * the framework build/SSR/dev integration. tsconfigPaths makes the `~/` alias
 * resolve like TypeScript does; this app mostly uses relative imports, but the
 * alias remains available for larger feature folders.
 */
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
  server: { allowedHosts: ["localhost.com"] },
});
