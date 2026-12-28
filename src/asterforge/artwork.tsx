import {
  LayoutDashboard,
  PanelsTopLeft,
  MessagesSquare,
  Bot,
  Workflow,
  Server,
  Library,
  Settings2,
} from "./icons";
export const moduleArtwork = {
  home: "Home",
  workspace: "Dashboard",
  "command-center": "Command Center",
  "neural-chat": "Neural Chat",
  "agent-builder": "Agent Builder",
  "ai-flows": "AI Flows",
  infrastructure: "Infrastructure",
  library: "Library",
  configuration: "Configuration",
} as const;
export type ModuleArtwork = keyof typeof moduleArtwork;

const symbols = {
  home: LayoutDashboard,
  workspace: LayoutDashboard,
  "command-center": PanelsTopLeft,
  "neural-chat": MessagesSquare,
  "agent-builder": Bot,
  "ai-flows": Workflow,
  infrastructure: Server,
  library: Library,
  configuration: Settings2,
};
export function ModuleArt({
  module,
  variant = "icon",
  className = "",
}: {
  module: ModuleArtwork;
  variant?: "icon" | "card" | "illustration";
  className?: string;
  loading?: "lazy";
}) {
  const Icon = symbols[module];
  return (
    <Icon
      className={"af-module-art " + className}
      aria-hidden
      size={variant === "icon" ? 24 : 28}
      data-module={module}
    />
  );
}
