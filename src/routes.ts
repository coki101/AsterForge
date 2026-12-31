import {
  type RouteConfig,
  layout,
  index,
  route,
} from "@react-router/dev/routes";

const local = process.env.NODE_ENV !== "production";
export default [
  // Public AsterForge experience and its dedicated workspace shell.
  index("routes/asterforge-public.tsx"),

  route("app/studio/*", "routes/development.tsx"),
  route("app/staking", "routes/staking.tsx"),
  route("app/launchpool/*", "routes/launchpool.tsx"),
  route("app/launchpad/*", "routes/launchpad.tsx"),
  route("launch/:slug", "routes/genesis-public.tsx"),
  route("token/:mint", "routes/token.tsx"),
  route("app/trading/*", "routes/trading.tsx"),
  route("app/security/*", "routes/security.tsx"),
  route("report/*", "routes/report.tsx"),
  route("app/forge/*", "routes/asterforge-forge.tsx"),
  ...(!local
    ? [
        route("app/:section?", "routes/asterforge-core.tsx"),
        route("*", "routes/asterforge-redirect.tsx"),
      ]
    : [
        route("design-system", "routes/asterforge-design-system.tsx"),
        route("app", "routes/asterforge-app-layout.tsx", [
          route(":section", "routes/asterforge-app-section.tsx"),
        ]),
        layout("routes/root-layout.tsx", [
          route("conversations", "routes/home.tsx"),
          route(
            "conversations/:conversationId/panel",
            "routes/conversation-panel.tsx",
          ),
          route("conversations/:conversationId", "routes/conversation.tsx"),
          route("launch", "routes/launch.tsx"),
          route("agents", "routes/agent-profiles-settings.tsx"),
          route("customize", "routes/extensions-hub.tsx"),
          route("marketplace", "routes/marketplace.tsx"),
          route("skills", "routes/skills-settings.tsx"),
          route("plugins", "routes/skills-plugins.tsx"),
          route("apps", "routes/canvas-extensions.tsx"),
          route(
            "extensions/:extensionName/*",
            "routes/canvas-extension-page.tsx",
          ),
          route("mcp", "routes/mcp.tsx"),
          route("projects/:projectId", "routes/project.tsx"),
          route("settings", "routes/settings.tsx", [
            index("routes/settings-index.tsx"),
            route("llm", "routes/llm-settings.tsx"),
            route("meta-llm", "routes/meta-llm-settings.tsx"),
            route("agent", "routes/agent-settings.tsx"),
            route("agents", "routes/agent-profiles-redirect.tsx"),
            route("condenser", "routes/condenser-settings.tsx"),
            route("agent-context", "routes/agent-context-settings.tsx"),
            route("verification", "routes/verification-settings.tsx"),
            route(
              "conversation-limits",
              "routes/conversation-limits-settings.tsx",
            ),
            route("runtime", "routes/runtime-settings.tsx"),
            route("app", "routes/app-settings.tsx"),
            route("experimental", "routes/experimental-settings.tsx"),
            route("secrets", "routes/secrets-settings.tsx"),
          ]),
          route("oauth/device/verify", "routes/device-verify.tsx"),
          route("automations", "routes/automations-list.tsx"),
          route("automations/git-sync", "routes/automation-git-sync.tsx"),
          route("automations/templates", "routes/automation-templates.tsx"),
          route("automations/events", "routes/automation-events.tsx"),
          route(
            "automations/new/:automationId",
            "routes/automation-setup-route.tsx",
          ),
          route("automations/setup", "routes/automation-setup-new.tsx"),
          route("automations/:automationId", "routes/automation-detail.tsx"),
          route("factories", "routes/factories-list.tsx"),
          route("factories/:factoryId", "routes/factory-detail.tsx"),
          route("factories/:factoryId/overview", "routes/factory-overview.tsx"),
          route("factories/:factoryId/worklogs", "routes/factory-worklogs.tsx"),
          route(
            "factories/:factoryId/description",
            "routes/factory-description.tsx",
          ),
          route(
            "shared/conversations/:conversationId",
            "routes/shared-conversation.tsx",
          ),
          // Unknown URLs (including /settings/<x>) render inside the app shell.
          route("*", "routes/not-found.tsx"),
        ]),
      ]),
] satisfies RouteConfig;
