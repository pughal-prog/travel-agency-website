import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Yatra Tours", short_name: "Yatra", description: "Book college tours and industrial visits, pay your share, track the bus.",
    start_url: "/", display: "standalone", background_color: "#f3eee4", theme_color: "#1f3d33",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "My bookings", url: "/account" }, { name: "Driver", url: "/driver" }],
  };
}
