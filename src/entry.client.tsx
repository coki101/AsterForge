/**
 * By default, Remix will handle hydrating your app on the client for you.
 * You are free to delete this file if you'd like to, but if you ever want it revealed again, you can run `npx remix reveal` ✨
 * For more information, see https://remix.run/file-conventions/entry.client
 */

import { HydratedRouter } from "react-router/dom";
import { startTransition, StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { isAuthRequired, getLockedCloudHost } from "./api/agent-server-config";
import { withBasePathSlash } from "./utils/base-path-url";

// Sign-in lands on the bare base path; the router only matches it with a
// trailing slash, so add the slash before hydrating.
const slashedUrl = withBasePathSlash(window.location, import.meta.env.BASE_URL);
if (slashedUrl) {
  window.history.replaceState(window.history.state, "", slashedUrl);
}

// Production only declares AsterForge routes. Keep all Canvas gates for
// native development, locked hosts and authenticated installations.
if (
  import.meta.env.DEV ||
  isAuthRequired() ||
  getLockedCloudHost() !== null ||
  location.pathname.endsWith("/pair")
) {
  void import("./native-entry").then((m) => m.mount());
} else {
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <HydratedRouter />
      </StrictMode>,
    );
  });
}
