import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vision AI Assistant",
    short_name: "Vision",
    description: "Avengers Vision-themed personal AI assistant with voice, MCP, YouTube, calendar, and stock research.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0F17",
    theme_color: "#0D9488",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
