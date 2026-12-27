import type { SVGProps } from "react";

/** Small, single-family AsterForge glyphs. Chamfered terminals and a 24px
 * optical grid keep controls legible even beside the dimensional artwork. */
type GlyphProps = SVGProps<SVGSVGElement> & { size?: number | string };
function glyph(name: string, paths: string[]) {
  function Glyph({ size = 20, strokeWidth = 1.65, ...props }: GlyphProps) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true" focusable="false"
        data-af-icon={name} {...props}>
        {paths.map((d) => <path key={d} d={d} />)}
      </svg>
    );
  }
  Glyph.displayName = name;
  return Glyph;
}
export const ArrowRight = glyph("arrow-right", ["M3 12h17M14 6l6 6-6 6"]);
export const ArrowUpRight = glyph("arrow-up-right", ["M6 18 18 6M7 6h11v11"]);
export const ExternalLink = glyph("external-link", ["M13 4h7v7M20 4l-9 9M9 5H5L3 7v12l2 2h12l2-2v-4"]);
export const Activity = glyph("activity", ["M2 12h5l3-7 4 14 3-7h5"]);
export const Home = glyph("core", ["m12 2 3.5 6.5L22 12l-6.5 3.5L12 22l-3.5-6.5L2 12l6.5-3.5L12 2Z","m12 8 4 4-4 4-4-4Z"]);
export const Command = glyph("command", ["M4 3h16l2 2v12l-2 2H4l-2-2V5Z","M7 8l3 3-3 3M13 14h4M8 22h8"]);
export const BrainCircuit = glyph("neural", ["M12 5 8 2 4 5v4l-2 3 2 3v4l4 3 4-3 4 3 4-3v-4l2-3-2-3V5l-4-3-4 3v14","M4 9h4l2 2M20 15h-4l-2-2M7 16h2M15 8h2"]);
export const Bot = glyph("agent", ["M6 6h12l3 3v10l-2 2H5l-2-2V9Z","M12 2v4M7 12h2M15 12h2M9 17h6M1 12v4M23 12v4"]);
export const Workflow = glyph("flow", ["M2 3h7v6H2ZM15 15h7v6h-7ZM15 3h7v6h-7ZM9 6h6M5.5 9v9H15M18.5 9v6"]);
export const Server = glyph("server", ["M4 3h16l2 2v5H2V5ZM2 14h20v5l-2 2H4l-2-2Z","M6 7h1M6 17h1M11 7h7M11 17h7"]);
export const BookOpen = glyph("library", ["M3 3h6l3 2 3-2h6v17h-6l-3 2-3-2H3ZM12 5v17","M6 8h3M6 12h3M15 8h3M15 12h3"]);
export const Settings2 = glyph("settings", ["M4 6h5m5 0h6M4 12h10m5 0h1M4 18h2m5 0h9","M9 3h5v6H9ZM14 9h5v6h-5ZM6 15h5v6H6Z"]);
export const Database = glyph("database", ["M4 6c0-2 3.6-4 8-4s8 2 8 4-3.6 4-8 4-8-2-8-4Z","M4 6v12c0 2 3.6 4 8 4s8-2 8-4V6M4 12c0 2 3.6 4 8 4s8-2 8-4"]);
export const Cpu = glyph("cpu", ["M6 6h12v12H6ZM9 9h6v6H9ZM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"]);
export const Bell = glyph("notification", ["M5 10V8a7 7 0 0 1 14 0v2l2 6H3ZM9 19l2 2h2l2-2"]);
export const Search = glyph("search", ["M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM15 15l6 6"]);
export const Filter = glyph("filter", ["M3 4h18l-7 8v7l-4 2v-9Z"]);
export const Menu = glyph("menu", ["M3 5h18M3 12h14M3 19h18"]);
export const X = glyph("close", ["M5 5l14 14M19 5 5 19"]);
export const Plus = glyph("create", ["M12 4v16M4 12h16"]);
export const Copy = glyph("copy", ["M8 7h12l2 2v11l-2 2H8l-2-2V9ZM3 16H2V4l2-2h12v1"]);
export const Trash2 = glyph("delete", ["M3 6h18M9 6V3h6v3M5 6l1 14 1 1h10l1-1 1-14M10 10v7M14 10v7"]);
export const Play = glyph("execute", ["m7 3 15 9-15 9Z"]);
export const Square = glyph("stop", ["M5 5h14v14H5Z"]);
export const Download = glyph("download", ["M12 2v13M7 10l5 5 5-5M3 16v5h18v-5"]);
export const Upload = glyph("upload", ["M12 16V3M7 8l5-5 5 5M3 16v5h18v-5"]);
export const Check = glyph("check", ["m4 12 5 5L20 6"]);
export const CheckCircle2 = glyph("connected", ["m12 2 8 4 2 6-2 6-8 4-8-4-2-6 2-6Z","m7 12 3 3 7-7"]);
export const CircleAlert = glyph("warning", ["m12 2 9 5v10l-9 5-9-5V7Z","M12 7v6M12 17h.01"]);
export const ChevronDown = glyph("chevron-down", ["m5 9 7 7 7-7"]);
export const Clock3 = glyph("clock", ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 6v6h5"]);
export const Code2 = glyph("code", ["m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"]);
export const FileText = glyph("file", ["M5 2h9l5 5v15H5ZM14 2v6h5M8 12h8M8 16h8"]);
export const FolderOpen = glyph("folder", ["M3 5h7l3 3h8v3M3 5l-1 15h17l3-10H7l-3 10"]);
export const Layers3 = glyph("layers", ["m12 2 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5"]);
export const Boxes = glyph("boxes", ["m12 2 7 4-7 4-7-4ZM5 6v6l7 4 7-4V6M2 12l7 4v6l-7-4ZM22 12l-7 4v6l7-4"]);
export const MessageSquare = glyph("conversation", ["M4 3h16l2 2v11l-2 2H9l-5 4v-4l-2-2V5ZM6 8h12M6 12h8"]);
export const MessageSquarePlus = glyph("new-conversation", ["M4 3h16l2 2v11l-2 2H9l-5 4v-4l-2-2V5ZM12 7v7M8.5 10.5h7"]);
export const Shield = glyph("shield", ["M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6Z","M12 7v7"]);
export const ShieldCheck = glyph("security", ["M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6Z","m7 12 3 3 7-7"]);
export const Sparkles = glyph("spark", ["m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3ZM20 2v4M18 4h4"]);
export const Zap = glyph("energy", ["m13 2-10 12h8l-1 8 11-13h-8Z"]);
export const Network = glyph("network", ["M9 2h6v6H9ZM2 16h6v6H2ZM16 16h6v6h-6ZM12 8v4H5v4M12 12h7v4"]);
export const Rocket = glyph("launch", ["M8 15 5 12l4-6 10-4 3 3-4 10-6 4ZM5 15l-3 7 7-3M14 8l3 3"]);
export const Wallet = glyph("wallet", ["M3 5h16l2 2v3M3 5v14l2 2h16v-6h-7v-5h7v5M3 5l3-3h12M16 12h1"]);
export const XSocial = glyph("x-social", ["M3 3h5l13 18h-5ZM21 3 3 21"]);
