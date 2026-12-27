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

export function ModuleArt({ module, className = "", ...props }: ArtProps & { module: ModuleArtwork }) {
  return <img src={"/asterforge/visuals/" + module + ".webp"} alt="" width={640} height={640}
    className={"af-module-art " + className} decoding="async" draggable={false} {...props} />;
}
export function CoreArt({ className = "", ...props }: ArtProps) {
  return <img src="/asterforge/visuals/aster-core.webp" srcSet="/asterforge/visuals/aster-core-mobile.webp 1200w, /asterforge/visuals/aster-core.webp 3840w" sizes="(max-width: 760px) 100vw, 65vw" alt="" width={3840} height={2160}
    className={"af-core-art " + className} decoding="async" draggable={false} {...props} />;
}
