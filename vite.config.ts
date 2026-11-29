import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/moment-graph/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: ["favicon.svg", "icon-192.png", "icon-512.png"],
      manifest: {
        name: "Moment Graph",
        short_name: "Moments",
        description: "Stock-style graphs with moment markers and story bubbles.",
        theme_color: "#14182e",
        background_color: "#14182e",
        display: "standalone",
        orientation: "portrait",
        start_url: "/moment-graph/",
        scope: "/moment-graph/",
        id: "/moment-graph/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,ico,webmanifest}"],
        navigateFallback: "/moment-graph/index.html",
        navigateFallbackDenylist: [/^\/moment-graph\/sw\.js/, /^\/moment-graph\/workbox-/],
      },
    }),
  ],
});
