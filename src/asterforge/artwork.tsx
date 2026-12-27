import type { ImgHTMLAttributes } from "react";

export const moduleArtwork = {
  home: "Home",
  "command-center": "Command Center",
  "neural-chat": "Neural Chat",
  "agent-builder": "Agent Builder",
  "ai-flows": "AI Flows",
  infrastructure: "Infrastructure",
  library: "Library",
  configuration: "Configuration",
} as const;
export type ModuleArtwork = keyof typeof moduleArtwork;

type ArtProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt">;
const root = "/asterforge/visuals/";

export function ModuleArt({
  module,
  variant = "icon",
  className = "",
  ...props
}: ArtProps & {
  module: ModuleArtwork;
  variant?: "icon" | "card" | "illustration";
}) {
  const icon = variant === "icon";
  const path = root + (icon ? "icons/" : "") + module;
  const widths = icon ? [24, 32, 48, 64, 96, 192] : [256, 512, 960];
  return (
    <img
      src={path + (icon ? "-48.webp" : "-512.webp")}
      srcSet={widths
        .map((width) => path + "-" + width + ".webp " + width + "w")
        .join(", ")}
      sizes={
        icon
          ? "(max-width: 760px) 48px, 40px"
          : variant === "card"
            ? "160px"
            : "(max-width: 760px) 96px, 144px"
      }
      alt=""
      width={icon ? 48 : 512}
      height={icon ? 48 : 288}
      className={"af-module-art " + className}
      decoding="async"
      draggable={false}
      {...props}
    />
  );
}
export function CoreArt({
  compact = false,
  className = "",
  ...props
}: ArtProps & { compact?: boolean }) {
  const path = root + (compact ? "home" : "aster-core");
  return (
    <img
      src={path + ".webp"}
      srcSet={
        path +
        "-512.webp 512w, " +
        path +
        "-960.webp 960w, " +
        path +
        ".webp 1672w"
      }
      sizes={
        compact
          ? "(max-width: 760px) 32vw, 440px"
          : "(max-width: 760px) 94vw, 52vw"
      }
      alt=""
      width={1672}
      height={941}
      className={"af-core-art " + className}
      decoding="async"
      draggable={false}
      {...props}
    />
  );
}
