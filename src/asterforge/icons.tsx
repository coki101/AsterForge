import type { SVGProps } from "react";

export {
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Activity,
  Home,
  Command,
  BrainCircuit,
  Bot,
  Workflow,
  Server,
  BookOpen,
  Settings2,
  Database,
  Cpu,
  Bell,
  Search,
  Filter,
  Menu,
  X,
  Plus,
  Copy,
  Trash2,
  Play,
  Square,
  Download,
  Upload,
  Check,
  CheckCircle2,
  CircleAlert,
  ChevronDown,
  Clock3,
  Code2,
  FileText,
  FolderOpen,
  Layers3,
  Boxes,
  MessageSquare,
  MessageSquarePlus,
  Shield,
  ShieldCheck,
  Sparkles,
  Zap,
  Network,
  Rocket,
  Wallet,
} from "lucide-react";
type GlyphProps = SVGProps<SVGSVGElement> & { size?: number | string };
function glyph(name: string, paths: string[]) {
  function Glyph({ size = 20, strokeWidth = 1.65, ...props }: GlyphProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        data-af-icon={name}
        {...props}
      >
        {paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    );
  }
  Glyph.displayName = name;
  return Glyph;
}
export const XSocial = glyph("x-social", ["M3 3h5l13 18h-5ZM21 3 3 21"]);
