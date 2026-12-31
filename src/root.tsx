import {
  Links,
  LinksFunction,
  Meta,
  MetaFunction,
  Outlet,
  Scripts,
  ScrollRestoration,
  useMatches,
} from "react-router";
import "./tailwind.css";
import "./index.css";
import React from "react";
import { getLockedCloudHost, isAuthRequired } from "#/api/agent-server-config";
import { AgentServerUIRoot } from "#/components/providers/agent-server-ui-root";
const Canvas = React.lazy(() => import("./native-canvas"));
import { buildAgentCanvasPath } from "#/utils/base-path";
import {
  applyColorTheme,
  COLOR_THEME_BOOTSTRAP_SCRIPT,
  readPersistedColorTheme,
} from "#/themes/color-themes";

/** Applies the persisted palette before paint; useEffect lands a frame late. */
function ColorThemeApplier() {
  React.useLayoutEffect(() => {
    applyColorTheme(readPersistedColorTheme());
  }, []);
  return null;
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <Meta />
        <Links />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body data-agent-server-ui="" className="m-0">
        <AgentServerUIRoot contentClassName="h-dvh min-h-0">
          <ColorThemeApplier />
          {children}
          <div id="modal-portal-exit" />
        </AgentServerUIRoot>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export const links: LinksFunction = () => [
  {
    rel: "apple-touch-icon",
    href: buildAgentCanvasPath("/apple-touch-icon.png"),
  },
  {
    rel: "icon",
    type: "image/svg+xml",
    href: buildAgentCanvasPath("/favicon.svg"),
  },
  {
    rel: "manifest",
    href: buildAgentCanvasPath("/site.webmanifest"),
  },
];

export const meta: MetaFunction = () => [
  { title: "AsterForge — AI Agent Platform" },
  {
    name: "description",
    content: "Build, orchestrate and scale AI agents with AsterForge.",
  },
];

// These routes are the independent AsterForge shell. Their services probe
// availability individually and render disconnected/empty states without an
// Agent Server. Match actual route IDs, not URL prefixes, so the upstream
// Canvas routes (including unknown paths) retain their bootstrap/auth gates.
const ASTERFORGE_STANDALONE_ROUTE_IDS = new Set([
  "routes/asterforge-public",
  "routes/asterforge-core",
  "routes/asterforge-forge",
  "routes/development",
  "routes/security",
  "routes/launchpool",
  "routes/staking",
  "routes/trading",
  "routes/launchpad",
  "routes/genesis-public",
  "routes/token",
  "routes/report",
  "routes/asterforge-redirect",
  "routes/asterforge-design-system",
  "routes/asterforge-app-layout",
]);

export default function App() {
  const matches = useMatches();
  const isStandaloneAsterForge = matches.some(({ id }) =>
    ASTERFORGE_STANDALONE_ROUTE_IDS.has(id),
  );

  // Explicit session-key or locked-Cloud deployments keep their original
  // protection. The public Render deployment has neither enabled and must
  // not be forced into the upstream backend wizard on a first visit.
  if (
    isStandaloneAsterForge &&
    !isAuthRequired() &&
    getLockedCloudHost() === null
  ) {
    return <Outlet />;
  }

  return (
    <React.Suspense fallback={null}>
      <Canvas />
    </React.Suspense>
  );
}
