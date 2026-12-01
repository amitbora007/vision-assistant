import net from "node:net";
import dns from "node:dns";
import { neon } from "@neondatabase/serverless";

// Prevent Node.js Happy Eyeballs / IPv6 autoselection timeouts on dual-stack networks
if (typeof net.setDefaultAutoSelectFamily === "function") {
  net.setDefaultAutoSelectFamily(false);
}
if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }
  return neon(url);
}
