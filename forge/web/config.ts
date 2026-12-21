export const brand = "AsterForge";
export const publicOrigin = import.meta.env?.VITE_SITE_ORIGIN;
export const repository =
  "https://github.com/coki101/AsterForge/tree/design-preview";

// Leave unset until verified project links are supplied.
export const links = {
  x: "",
  mint: "",
  token: "",
  ticker: "",
  buy: "https://pump.fun/coin/",
};

export const endpoint =
  import.meta.env?.VITE_API_ORIGIN ||
  "https://asterforge-evidence-api.onrender.com";
