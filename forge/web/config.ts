import { publicConfig } from "../../src/asterforge/public-config.ts";
const info = publicConfig(import.meta.env?.VITE_ASTERFORGE_X_URL);
export const brand = "AsterForge";
export const repository = info.github;
export const links = { x: info.x, mint: info.ca };
export const endpoint = (import.meta.env?.VITE_API_ORIGIN ?? "").replace(
  /\/$/,
  "",
);
