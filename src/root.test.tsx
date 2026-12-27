import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  setActiveSelection,
  setRegisteredBackends,
} from "#/api/backend-registry/active-store";
import {
  __resetHealthStoreForTests,
  recordBackendFailure,
} from "#/api/backend-registry/health-store";
import { MAX_CONSECUTIVE_FAILURES } from "#/api/backend-registry/health-storage";
import { CLOUD_BACKEND_API_KEY_OR_NETWORK_ERROR } from "#/hooks/query/use-backends-health";
import type { Backend } from "#/api/backend-registry/types";
import { ActiveBackendProvider } from "#/contexts/active-backend-context";
import { ONBOARDING_COMPLETED_STORAGE_KEY } from "#/components/features/onboarding/use-onboarding-completion";
import App from "#/root";
import AsterForgePublic from "#/routes/asterforge-public";
import AsterForgeAppLayout from "#/routes/asterforge-app-layout";
import userEvent from "@testing-library/user-event";

// The recovery screen lazy-loads the Manage Backends modal; stub it so the test
// asserts the routing decision rather than the modal's internals.
vi.mock("#/components/features/backends/manage-backends-modal", () => ({
  ManageBackendsModal: () => <div data-testid="manage-backends-modal" />,
}));

const cloudBackend: Backend = {
  id: "cloud-ohe",
  name: "Adorable Enterprise",
  host: "https://app.adorable.build.one",
  apiKey: "oh-cloud-key",
  kind: "cloud",
};

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        path: "/",
        Component: App,
        children: [
          { index: true, element: <div data-testid="app-outlet-content" /> },
        ],
      },
    ],
    { initialEntries: ["/"] },
  );

  return render(
    <QueryClientProvider client={queryClient}>
      <ActiveBackendProvider>
        <RouterProvider router={router} />
      </ActiveBackendProvider>
    </QueryClientProvider>,
  );
}

describe("App root — active cloud backend connectivity gate", () => {
  beforeEach(() => {
    localStorage.clear();
    __resetHealthStoreForTests();
    localStorage.setItem(ONBOARDING_COMPLETED_STORAGE_KEY, "1");
    setRegisteredBackends([cloudBackend]);
    setActiveSelection({ backendId: cloudBackend.id });
  });

  afterEach(() => {
    setActiveSelection(null);
    setRegisteredBackends([]);
    localStorage.clear();
    __resetHealthStoreForTests();
  });

  it("shows the backend recovery screen when the active cloud backend is unreachable (CORS/network)", async () => {
    // Emulate a self-hosted OHE that doesn't allow this frontend's origin:
    // repeated CORS/network probe failures until the backend is disabled.
    for (let i = 0; i < MAX_CONSECUTIVE_FAILURES; i += 1) {
      recordBackendFailure(
        cloudBackend.id,
        new Error(CLOUD_BACKEND_API_KEY_OR_NETWORK_ERROR),
      );
    }

    renderApp();

    expect(
      await screen.findByTestId("agent-server-onboarding-screen"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("app-outlet-content")).not.toBeInTheDocument();
  });
});

describe("AsterForge shell without an Agent Server", () => {
  beforeEach(() => {
    localStorage.clear();
    setActiveSelection(null);
    setRegisteredBackends([]);
    __resetHealthStoreForTests();
  });

  afterEach(() => {
    setActiveSelection(null);
    setRegisteredBackends([]);
    localStorage.clear();
    __resetHealthStoreForTests();
    delete (window as unknown as Record<string, unknown>)
      .__AGENT_CANVAS_AUTH_REQUIRED__;
  });

  function renderAsterForge(initialEntry = "/") {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const router = createMemoryRouter(
      [
        {
          path: "/",
          Component: App,
          children: [
            {
              id: "routes/asterforge-public",
              index: true,
              Component: AsterForgePublic,
            },
            {
              id: "routes/asterforge-app-layout",
              path: "app",
              Component: AsterForgeAppLayout,
              children: [
                {
                  path: ":section",
                  element: <div data-testid="workspace-content" />,
                },
              ],
            },
            {
              path: "conversations",
              element: <div data-testid="native-conversations" />,
            },
          ],
        },
      ],
      { initialEntries: [initialEntry] },
    );
    return render(
      <QueryClientProvider client={queryClient}>
        <ActiveBackendProvider>
          <RouterProvider router={router} />
        </ActiveBackendProvider>
      </QueryClientProvider>,
    );
  }

  it("opens the public landing and navigates to the workspace for a first-time visitor", async () => {
    renderAsterForge();
    const explore = await screen.findByRole("link", {
      name: /Explore AsterForge/i,
    });
    expect(
      screen.queryByTestId("first-run-onboarding-screen"),
    ).not.toBeInTheDocument();
    await userEvent.click(explore);
    expect(await screen.findByTestId("workspace-content")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Neural Chat" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("first-run-onboarding-screen"),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem(ONBOARDING_COMPLETED_STORAGE_KEY)).toBeNull();
  });

  it("returns from the dashboard to the public contract panel", async () => {
    renderAsterForge("/app/home");
    const back = await screen.findByRole("link", { name: "Back to home" });
    expect(back).toHaveAttribute("href", "/");
    expect(
      screen.getByRole("link", { name: "AsterForge home" }),
    ).toHaveAttribute("href", "/");
    await userEvent.click(back);
    expect(
      await screen.findByRole("region", { name: "Solana contract address" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy CA" })).toBeVisible();
  });

  it("allows direct navigation to a workspace route without marking setup complete", async () => {
    renderAsterForge("/app/infrastructure");
    expect(await screen.findByTestId("workspace-content")).toBeInTheDocument();
    expect(
      screen.queryByTestId("first-run-onboarding-screen"),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem(ONBOARDING_COMPLETED_STORAGE_KEY)).toBeNull();
  });

  it("preserves the native onboarding gate on Canvas conversations", async () => {
    renderAsterForge("/conversations");
    expect(
      await screen.findByTestId("first-run-onboarding-screen"),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("native-conversations"),
    ).not.toBeInTheDocument();
  });

  it("preserves explicit authentication requirements on AsterForge workspace routes", async () => {
    (
      window as unknown as Record<string, unknown>
    ).__AGENT_CANVAS_AUTH_REQUIRED__ = true;
    renderAsterForge("/app/home");
    expect(
      await screen.findByTestId("first-run-onboarding-screen"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("workspace-content")).not.toBeInTheDocument();
  });
});
