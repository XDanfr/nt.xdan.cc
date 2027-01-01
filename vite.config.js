import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/@material/material-color-utilities")) {
            return "vendor-mcu";
          }
          if (id.includes("node_modules/@m3e") || id.includes("node_modules/lit")) {
            return "vendor-m3e";
          }
        },
      },
    },
  },
});
