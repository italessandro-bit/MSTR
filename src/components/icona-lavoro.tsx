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
  Bone,
  ChevronsLeftRight,
  ArrowBigUpDash,
  ArrowBigDownDash,
  CornerUpLeft,
  Send,
  Rocket,
  LocateFixed,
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

function Svg24({ className, style, strokeWidth = 2, children }: PropsIcona & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden>
      {children}
    </svg>
  );
}

// Colpo di testa: testa di profilo che colpisce la palla
function Testa(p: PropsIcona) {
  return (
    <Svg24 {...p}>
      <path d="M13.5 21v-2.6h1.9a1.6 1.6 0 0 0 1.6-1.6v-2.2l1.6-.6-1.6-3.2A6.2 6.2 0 0 0 4.9 9.9c0 2.3 1 3.6 2.1 4.8V21" />
      <circle cx="18.5" cy="4.5" r="2.8" fill="currentColor" fillOpacity={0.25} />
      <path d="M14.6 7.4 16 6.4" />
    </Svg24>
  );
}

// Rimessa laterale: due mani aperte che tengono la palla
const MANO =
  "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15";
function DueMani(p: PropsIcona) {
  const sw = ((p.strokeWidth ?? 2) / 0.56).toFixed(2);
  return (
    <Svg24 {...p}>
      <circle cx="12" cy="5.2" r="3.9" fill="currentColor" fillOpacity={0.25} />
      <g transform="translate(11.6 10.4) scale(0.56)" strokeWidth={sw}>
        <path d={MANO} />
      </g>
      <g transform="translate(12.4 10.4) scale(-0.56 0.56)" strokeWidth={sw}>
        <path d={MANO} />
      </g>
    </Svg24>
  );
}

// Tuffo del portiere: corpo in volo verso la palla
function Tuffo(p: PropsIcona) {
  return (
    <Svg24 {...p}>
      <circle cx="20" cy="4" r="2.2" fill="currentColor" fillOpacity={0.25} />
      <circle cx="13.6" cy="9.4" r="1.9" />
      <path d="M12 11.2 6.2 16.8" />
      <path d="M6.2 16.8 2 17.6M6.2 16.8 4.4 21" />
      <path d="M12 11.2 17.6 6.4" />
      <path d="M2 21.5h20" strokeWidth={1} opacity={0.5} />
    </Svg24>
  );
}

// Porta vuota con la rete (portieri)
function Porta(p: PropsIcona) {
  return (
    <Svg24 {...p}>
      <path d="M2.5 20V5.5h19V20" />
      <path d="M2.5 10.5h19M2.5 15.5h19M8.5 5.5V20M15 5.5V20" strokeWidth={0.9} opacity={0.55} />
      <path d="M1 20h22" />
    </Svg24>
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
  testa: Testa,
  "due-mani": DueMani,
  tuffo: Tuffo,
  porta: Porta,
  bone: Bone,
  "chevrons-left-right": ChevronsLeftRight,
  "arrow-big-up-dash": ArrowBigUpDash,
  "arrow-big-down-dash": ArrowBigDownDash,
  "corner-up-left": CornerUpLeft,
  send: Send,
  rocket: Rocket,
  "locate-fixed": LocateFixed,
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
