import {
  Activity,
  ArrowRightLeft,
  ArrowUpFromDot,
  ArrowUpFromLine,
  Brain,
  CircleDot,
  Compass,
  Crosshair,
  Dumbbell,
  Ellipsis,
  Eye,
  Flag,
  Flame,
  Footprints,
  Goal,
  Grab,
  Hand,
  Handshake,
  HeartPulse,
  Hourglass,
  LayoutGrid,
  Leaf,
  Magnet,
  MoveHorizontal,
  MoveUpRight,
  MoveVertical,
  Network,
  Orbit,
  PersonStanding,
  Rabbit,
  Radar,
  Repeat,
  Route,
  Scale,
  Shield,
  ShieldHalf,
  ShieldX,
  Shrink,
  Shuffle,
  Snowflake,
  Sparkles,
  Swords,
  Target,
  Timer,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  Waypoints,
  Wind,
  Zap,
  HandFist,
  PersonArmsSpread,
  PersonRunning,
  RefreshCw,
  Shirt,
  SportShoe,
  TrafficCone,
  Triangle,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import { Guantone } from "@/components/icone-sport";

type PropsIcona = { className?: string; style?: CSSProperties; strokeWidth?: number; "aria-hidden"?: boolean };

// Tiro: la porta vista di fronte, con la palla che gonfia la rete
function Tiro({ className, style, strokeWidth = 2 }: PropsIcona) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden>
      <path d="M2.5 20V5.5h19V20" />
      <path d="M2.5 10.5h19M2.5 15.5h19M8.5 5.5V20M15 5.5V20" strokeWidth={0.9} opacity={0.55} />
      <circle cx="16.5" cy="10.5" r="3.4" fill="currentColor" fillOpacity={0.25} />
      <path d="M1 20h22" />
    </svg>
  );
}

function IconaGuantone({ className, style }: PropsIcona) {
  return (
    <span style={style} className="inline-flex">
      <Guantone colore="currentColor" className={className} />
    </span>
  );
}

// Icone a disposizione per tipi di fase, tipologie ed aspetti (la chiave
// è quella salvata in categoria_lavoro.icona)
export const ICONE_LAVORO: Record<string, LucideIcon | ((p: PropsIcona) => React.JSX.Element)> = {
  tiro: Tiro,
  guantone: IconaGuantone,
  "person-running": PersonRunning,
  "person-arms-spread": PersonArmsSpread,
  shirt: Shirt,
  "hand-fist": HandFist,
  "traffic-cone": TrafficCone,
  triangle: Triangle,
  "refresh-cw": RefreshCw,
  "sport-shoe": SportShoe,
  flame: Flame,
  target: Target,
  trophy: Trophy,
  wind: Wind,
  snowflake: Snowflake,
  leaf: Leaf,
  ellipsis: Ellipsis,
  "circle-dot": CircleDot,
  footprints: Footprints,
  repeat: Repeat,
  swords: Swords,
  goal: Goal,
  network: Network,
  waypoints: Waypoints,
  dumbbell: Dumbbell,
  hand: Hand,
  grab: Grab,
  sparkles: Sparkles,
  shuffle: Shuffle,
  "arrow-right-left": ArrowRightLeft,
  magnet: Magnet,
  "arrow-up-from-dot": ArrowUpFromDot,
  shield: Shield,
  "shield-x": ShieldX,
  "shield-half": ShieldHalf,
  "move-up-right": MoveUpRight,
  "user-check": UserCheck,
  users: Users,
  "move-horizontal": MoveHorizontal,
  "move-vertical": MoveVertical,
  orbit: Orbit,
  "arrow-up-from-line": ArrowUpFromLine,
  crosshair: Crosshair,
  shrink: Shrink,
  "layout-grid": LayoutGrid,
  "trending-up": TrendingUp,
  "trending-down": TrendingDown,
  flag: Flag,
  "heart-pulse": HeartPulse,
  zap: Zap,
  rabbit: Rabbit,
  "person-standing": PersonStanding,
  scale: Scale,
  route: Route,
  timer: Timer,
  hourglass: Hourglass,
  compass: Compass,
  radar: Radar,
  eye: Eye,
  brain: Brain,
  handshake: Handshake,
  activity: Activity,
};

export function IconaLavoro({ icona, className = "h-4 w-4", style }: { icona: string | null | undefined; className?: string; style?: CSSProperties }) {
  const Icona = (icona && ICONE_LAVORO[icona]) || CircleDot;
  return <Icona className={className} style={style} aria-hidden strokeWidth={2.2} />;
}
