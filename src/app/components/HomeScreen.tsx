import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { Clock, Wind, Moon, Sun, Music2, ChevronLeft, Wifi, WifiOff, Star } from "lucide-react";
import { logMood, getMoodLogs, type MoodType, type MoodLog } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

type Mood = MoodType;

const moodOptions: { label: Mood; emoji: string; color: string; bg: string; darkBg: string }[] = [
  { label: "Happy",    emoji: "😊", color: "#6BAD6B", bg: "#E8F5E8", darkBg: "#1A2E1A" },
  { label: "Calm",     emoji: "😌", color: "#7AA8C4", bg: "#E3F1F8", darkBg: "#162030" },
  { label: "Anxious",  emoji: "😰", color: "#C4A857", bg: "#FAF3DC", darkBg: "#2A2210" },
  { label: "Stressed", emoji: "😤", color: "#C47A7A", bg: "#FAE8E8", darkBg: "#2A1515" },
  { label: "Tired",    emoji: "😴", color: "#9A8FC4", bg: "#EEE8FA", darkBg: "#1E1830" },
];

const moodScoreMap: Record<MoodType, number> = { Happy: 5, Calm: 4, Tired: 2, Anxious: 2, Stressed: 1 };
const moodLabels = ["", "Low", "Fair", "Okay", "Good", "Great"];

// Called whenever a session moves from paused → playing; persisted per user
export function recordSessionPlay(userId: string) {
  const key = `ms-sessions-${userId}`;
  const prev = parseInt(localStorage.getItem(key) ?? "0", 10);
  localStorage.setItem(key, String((isNaN(prev) ? 0 : prev) + 1));
}

export const ALL_SESSIONS = [
  { id: 1,  title: "5-Min Anxiety Relief",    duration: "5 min",  icon: Wind,   color: "#7AA8C4", bg: "#E3F1F8", darkBg: "#162030", freq: 174, bpm: 60, category: "Anxiety",  desc: "Quick relief from anxious thoughts using slow breath pacing." },
  { id: 2,  title: "Deep Sleep Meditation",   duration: "15 min", icon: Moon,   color: "#9A8FC4", bg: "#EEE8FA", darkBg: "#1E1830", freq: 432, bpm: 50, category: "Sleep",    desc: "Drift into restful sleep with deep delta-wave tones." },
  { id: 3,  title: "Morning Energy Boost",    duration: "8 min",  icon: Sun,    color: "#C4A857", bg: "#FAF3DC", darkBg: "#2A2210", freq: 528, bpm: 80, category: "Energy",   desc: "Start your day with vitality and positive intention." },
  { id: 4,  title: "Focus & Clarity",         duration: "10 min", icon: Music2, color: "#6BAD6B", bg: "#E8F5E8", darkBg: "#1A2E1A", freq: 396, bpm: 70, category: "Focus",    desc: "Sharpen concentration for study or deep work sessions." },
  { id: 5,  title: "Stress Release",          duration: "12 min", icon: Wind,   color: "#C47A7A", bg: "#FAE8E8", darkBg: "#2A1515", freq: 285, bpm: 55, category: "Stress",   desc: "Release tension stored in body and mind with body scan." },
  { id: 6,  title: "Self-Compassion",         duration: "7 min",  icon: Star,   color: "#E891A3", bg: "#FDEAF0", darkBg: "#2A1020", freq: 639, bpm: 65, category: "Mood",     desc: "Cultivate kindness toward yourself on hard days." },
  { id: 7,  title: "Box Breathing",           duration: "5 min",  icon: Wind,   color: "#7AA8C4", bg: "#E3F1F8", darkBg: "#162030", freq: 200, bpm: 60, category: "Anxiety",  desc: "4-4-4-4 breathwork to activate the parasympathetic system." },
  { id: 8,  title: "Evening Wind-Down",       duration: "10 min", icon: Moon,   color: "#9A8FC4", bg: "#EEE8FA", darkBg: "#1E1830", freq: 320, bpm: 52, category: "Sleep",    desc: "Transition from a busy day to restful evening calm." },
  { id: 9,  title: "Burnout Recovery",        duration: "20 min", icon: Sun,    color: "#6BAD6B", bg: "#E8F5E8", darkBg: "#1A2E1A", freq: 417, bpm: 48, category: "Stress",   desc: "For professionals and students overwhelmed by overwork." },
  { id: 10, title: "Gratitude Practice",      duration: "6 min",  icon: Star,   color: "#C4A857", bg: "#FAF3DC", darkBg: "#2A2210", freq: 528, bpm: 68, category: "Mood",     desc: "Shift perspective with a guided gratitude reflection." },
];

const CATEGORIES = ["All", "Anxiety", "Sleep", "Energy", "Focus", "Stress", "Mood"];

interface ChartPoint { day: string; score: number; }

function buildChartData(logs: MoodLog[]): ChartPoint[] {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - (6 - i));
    const dayLogs = logs.filter(l => new Date(l.created_at).toDateString() === d.toDateString());
    // score 0 means "no data for this day" — not drawn on chart
    const avg = dayLogs.length
      ? Math.round(dayLogs.reduce((s, l) => s + (moodScoreMap[l.mood_type] ?? 3), 0) / dayLogs.length)
      : 0;
    return { day: days[d.getDay()], score: avg };
  });
}

function MoodChart({ data }: { data: ChartPoint[] }) {
  const { theme: t } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const W = 310, H = 130, padL = 28, padR = 12, padT = 10, padB = 24;
  const innerW = W - padL - padR, innerH = H - padT - padB;

  const points = data.map((d, i) => ({
    x: padL + (i / (data.length - 1)) * innerW,
    y: d.score > 0 ? padT + innerH - ((d.score - 1) / 4) * innerH : padT + innerH / 2,
    day: d.day, score: d.score, hasData: d.score > 0, idx: i,
  }));

  const hasAnyData = points.some(p => p.hasData);

  // Build connected segments — only connect adjacent points that both have data
  const segments: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (let i = 0; i < points.length - 1; i++) {
    if (points[i].hasData && points[i + 1].hasData) {
      segments.push({ x1: points[i].x, y1: points[i].y, x2: points[i + 1].x, y2: points[i + 1].y });
    }
  }

  // Area fill for connected segments only
  const realPts = points.filter(p => p.hasData);
  const areaPath = realPts.length > 1
    ? `M${realPts[0].x},${padT + innerH} ` + realPts.map(p => `L${p.x},${p.y}`).join(" ") + ` L${realPts[realPts.length - 1].x},${padT + innerH} Z`
    : "";

  return (
    <svg width={W} height={H} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6BAD6B" stopOpacity={t.isDark ? 0.3 : 0.18} />
          <stop offset="100%" stopColor="#6BAD6B" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Grid */}
      {[1, 3, 5].map(tick => {
        const y = padT + innerH - ((tick - 1) / 4) * innerH;
        return (
          <g key={`yt-${tick}`}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={t.border} strokeWidth={1} strokeDasharray="4 3" />
            <text x={padL - 4} y={y + 4} textAnchor="end" fontSize={9} fill={t.textSubtle}>{tick}</text>
          </g>
        );
      })}

      {hasAnyData ? (
        <>
          {areaPath && <path d={areaPath} fill="url(#areaGrad)" />}
          {/* Line segments — only between days that have data */}
          {segments.map((seg, i) => (
            <line key={`seg-${i}`} x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2}
              stroke="#6BAD6B" strokeWidth={2.5} strokeLinecap="round" />
          ))}
        </>
      ) : (
        /* No data at all — show a flat dashed centre line */
        <line x1={padL} y1={padT + innerH / 2} x2={W - padR} y2={padT + innerH / 2}
          stroke={t.border} strokeWidth={1.5} strokeDasharray="6 4" />
      )}

      {/* Points */}
      {points.map(p => (
        <g key={`dp-${p.idx}`}
          onMouseEnter={() => setHoveredIdx(p.idx)}
          onMouseLeave={() => setHoveredIdx(null)}
          style={{ cursor: p.hasData ? "pointer" : "default" }}
        >
          {p.hasData ? (
            <circle cx={p.x} cy={p.y} r={hoveredIdx === p.idx ? 6 : 4}
              fill="#6BAD6B" stroke={t.card} strokeWidth={2} />
          ) : (
            /* Empty circle for days without a check-in */
            <circle cx={p.x} cy={padT + innerH / 2} r={3}
              fill={t.card} stroke={t.border} strokeWidth={1.5} />
          )}
          <text x={p.x} y={H - 4} textAnchor="middle" fontSize={10} fill={t.textSubtle}>{p.day}</text>
          {hoveredIdx === p.idx && p.hasData && (
            <g>
              <rect x={p.x - 28} y={p.y - 34} width={56} height={24} rx={6}
                fill={t.isDark ? "#DFF0DF" : "#2A3A2A"} opacity={0.95} />
              <text x={p.x} y={p.y - 17} textAnchor="middle" fontSize={11}
                fill={t.isDark ? "#1A1D1A" : "#fff"} fontWeight="700">{moodLabels[p.score]}</text>
            </g>
          )}
        </g>
      ))}

      {/* "No data yet" label */}
      {!hasAnyData && (
        <text x={W / 2} y={padT + innerH / 2 - 14} textAnchor="middle" fontSize={11} fill={t.textSubtle}>
          No check-ins yet this week
        </text>
      )}
    </svg>
  );
}

function AudioWaveform({ isPlaying, color, freq, bpm }: { isPlaying: boolean; color: string; freq: number; bpm: number }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const acRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const activeRef = useRef(false);

  const drawIdle = useCallback(() => {
    const cv = cvRef.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = color + "44"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, cv.height / 2); ctx.lineTo(cv.width, cv.height / 2); ctx.stroke();
  }, [color]);

  const drawFrame = useCallback(() => {
    const cv = cvRef.current; const analyser = analyserRef.current;
    if (!cv || !analyser) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const buf = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(buf);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.shadowColor = color; ctx.shadowBlur = 5;
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
    buf.forEach((v, i) => { const y = (v / 128) * (cv.height / 2); i === 0 ? ctx.moveTo(0, y) : ctx.lineTo(i * (cv.width / buf.length), y); });
    ctx.lineTo(cv.width, cv.height / 2); ctx.stroke(); ctx.shadowBlur = 0;
    rafRef.current = requestAnimationFrame(drawFrame);
  }, [color]);

  useEffect(() => {
    if (isPlaying) {
      if (activeRef.current) return;
      activeRef.current = true;
      if (!acRef.current) acRef.current = new AudioContext();
      const ac = acRef.current;
      const analyser = ac.createAnalyser(); analyser.fftSize = 256; analyserRef.current = analyser;
      const osc = ac.createOscillator(); osc.type = "sine"; osc.frequency.setValueAtTime(freq, ac.currentTime);
      const lfo = ac.createOscillator(); lfo.frequency.value = bpm / 60;
      const lfoGain = ac.createGain(); lfoGain.gain.value = freq * 0.02;
      lfo.connect(lfoGain); lfoGain.connect(osc.frequency); lfo.start();
      const gain = ac.createGain(); gain.gain.setValueAtTime(0, ac.currentTime);
      gain.gain.linearRampToValueAtTime(0.06, ac.currentTime + 0.4); gainRef.current = gain;
      osc.connect(gain); gain.connect(analyser); analyser.connect(ac.destination); osc.start(); oscRef.current = osc;
      drawFrame();
    } else {
      cancelAnimationFrame(rafRef.current);
      if (oscRef.current && gainRef.current && acRef.current && acRef.current.state !== "closed") {
        const ac = acRef.current;
        try { gainRef.current.gain.linearRampToValueAtTime(0, ac.currentTime + 0.3); oscRef.current.stop(ac.currentTime + 0.35); } catch {}
        oscRef.current = null; gainRef.current = null; analyserRef.current = null;
      }
      activeRef.current = false; drawIdle();
    }
  }, [isPlaying, freq, bpm, drawFrame, drawIdle]);

  useEffect(() => {
    drawIdle();
    return () => {
      cancelAnimationFrame(rafRef.current);
      try { oscRef.current?.stop(); } catch {}
      if (acRef.current && acRef.current.state !== "closed") acRef.current.close();
    };
  }, [drawIdle]);

  return <canvas ref={cvRef} width={96} height={28} style={{ display: "block", borderRadius: 4 }} />;
}

function SessionCard({ session, isPlaying, onToggle, wide = false }: { session: typeof ALL_SESSIONS[0]; isPlaying: boolean; onToggle: () => void; wide?: boolean }) {
  const { theme: t } = useTheme();
  const Icon = session.icon;
  const cardBg = t.isDark ? session.darkBg : session.bg;
  return (
    <div style={{ flexShrink: 0, width: wide ? "100%" : 162, background: t.card, borderRadius: 18, padding: "14px 14px 12px", boxShadow: `0 2px 12px ${t.shadow}`, border: `2px solid ${isPlaying ? session.color : "transparent"}`, transition: "border-color 0.2s, background 0.4s" }}>
      <div style={{ display: "flex", alignItems: wide ? "center" : "flex-start", gap: wide ? 14 : 0, flexDirection: wide ? "row" : "column" }}>
        <div style={{ width: 40, height: 40, borderRadius: 12, background: cardBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginBottom: wide ? 0 : 8 }}>
          <Icon size={20} color={session.color} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ color: t.text, margin: "0 0 2px", fontSize: wide ? 14 : 12, fontWeight: 600, lineHeight: 1.3 }}>{session.title}</p>
          <p style={{ color: t.textMuted, margin: 0, fontSize: 10, display: "flex", alignItems: "center", gap: 3 }}>
            <Clock size={9} style={{ display: "inline" }} /> {session.duration}
            {wide && <span style={{ marginLeft: 6, background: cardBg, color: session.color, padding: "1px 7px", borderRadius: 10, fontSize: 10, fontWeight: 500 }}>{session.category}</span>}
          </p>
          {wide && <p style={{ color: t.textSubtle, margin: "4px 0 0", fontSize: 11, lineHeight: 1.4 }}>{session.desc}</p>}
        </div>
        {wide && (
          <button onClick={onToggle} style={{ flexShrink: 0, width: 40, height: 40, borderRadius: 20, border: "none", background: isPlaying ? session.color : cardBg, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: isPlaying ? `0 3px 10px ${session.color}55` : "none", transition: "all 0.18s" }}>
            {isPlaying ? <span style={{ display: "flex", gap: 2 }}><span style={{ width: 2.5, height: 10, background: "#fff", borderRadius: 2 }} /><span style={{ width: 2.5, height: 10, background: "#fff", borderRadius: 2 }} /></span>
              : <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 1l9 5-9 5V1z" fill={session.color} /></svg>}
          </button>
        )}
      </div>
      {!wide && (
        <>
          <div style={{ marginBottom: 8, marginTop: 4 }}><AudioWaveform isPlaying={isPlaying} color={session.color} freq={session.freq} bpm={session.bpm} /></div>
          <button onClick={onToggle} style={{ width: "100%", padding: "7px 0", borderRadius: 10, border: "none", background: isPlaying ? session.color : cardBg, color: isPlaying ? "#fff" : session.color, fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 0.18s", boxShadow: isPlaying ? `0 3px 10px ${session.color}55` : "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
            {isPlaying ? <><span style={{ display: "flex", gap: 2 }}><span style={{ width: 2.5, height: 9, background: "#fff", borderRadius: 2 }} /><span style={{ width: 2.5, height: 9, background: "#fff", borderRadius: 2 }} /></span>Pause</> : "▶ Play"}
          </button>
        </>
      )}
    </div>
  );
}

function AllSessionsView({ playingId, onToggle, onBack }: { playingId: number | null; onToggle: (id: number) => void; onBack: () => void }) {
  const { theme: t } = useTheme();
  const [cat, setCat] = useState("All");
  const filtered = cat === "All" ? ALL_SESSIONS : ALL_SESSIONS.filter(s => s.category === cat);
  const playing = ALL_SESSIONS.find(s => s.id === playingId);
  return (
    <div style={{ backgroundColor: t.bg, minHeight: "100%", display: "flex", flexDirection: "column", transition: "background 0.4s" }}>
      <div style={{ background: `linear-gradient(160deg, ${t.isDark ? "#162030" : "#E3F1F8"} 0%, ${t.headerMid} 100%)`, padding: "20px 16px 18px", borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", color: "#6BAD6B", display: "flex", alignItems: "center" }}><ChevronLeft size={22} /></button>
          <h1 style={{ color: t.text, margin: 0, fontSize: 20, fontWeight: 700 }}>All Sessions</h1>
        </div>
        {playingId && playing && (
          <div style={{ background: playing.color + "22", borderRadius: 12, padding: "8px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <div style={{ width: 7, height: 7, borderRadius: 4, background: playing.color }} />
            <div style={{ flex: 1 }}>
              <p style={{ color: t.text, margin: 0, fontSize: 12, fontWeight: 600 }}>Now playing</p>
              <p style={{ color: t.textMuted, margin: 0, fontSize: 11 }}>{playing.title}</p>
            </div>
            <div style={{ width: 140 }}><AudioWaveform isPlaying color={playing.color} freq={playing.freq} bpm={playing.bpm} /></div>
          </div>
        )}
        <div style={{ display: "flex", gap: 8, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 2 }}>
          {CATEGORIES.map(c => (
            <button key={c} onClick={() => setCat(c)} style={{ flexShrink: 0, padding: "5px 14px", borderRadius: 20, border: "1.5px solid", borderColor: cat === c ? "#7AA8C4" : t.border, background: cat === c ? (t.isDark ? "#162030" : "#E3F1F8") : t.card, color: cat === c ? "#7AA8C4" : t.textMuted, fontSize: 12, fontWeight: 500, cursor: "pointer", transition: "all 0.15s" }}>{c}</button>
          ))}
        </div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: 10 }}>
        {filtered.map(s => <SessionCard key={s.id} session={s} isPlaying={playingId === s.id} onToggle={() => onToggle(s.id)} wide />)}
      </div>
    </div>
  );
}

type LogState = "idle" | "loading" | "success" | "error";

// ── "Why do you feel this way?" sheet ────────────────────────────────────────

// ── Time-aware scene illustration ─────────────────────────────────────────────

type TimeOfDay = "dawn" | "day" | "evening" | "night";

function getTimeOfDay(hour: number): TimeOfDay {
  if (hour >= 5  && hour < 7)  return "dawn";
  if (hour >= 7  && hour < 19) return "day";
  if (hour >= 19 && hour < 21) return "evening";
  return "night";
}

// Shared animated hills + tree used in all scenes
function SceneBase({ hillFill, hillFill2, treeFill, treeFill2, isDark }: { hillFill: string; hillFill2: string; treeFill: string; treeFill2: string; isDark: boolean }) {
  return (
    <>
      <ellipse cx="110" cy="92" rx="100" ry="9" fill={isDark ? "#1A2E1A" : "#D4E8D4"} opacity="0.35" />
      <motion.path
        d="M0 90 Q40 50 80 70 Q110 85 140 60 Q170 40 220 65 L220 100 L0 100Z"
        fill={hillFill}
        animate={{ d: [
          "M0 90 Q40 50 80 70 Q110 85 140 60 Q170 40 220 65 L220 100 L0 100Z",
          "M0 92 Q40 52 80 68 Q110 83 140 62 Q170 42 220 63 L220 100 L0 100Z",
          "M0 90 Q40 50 80 70 Q110 85 140 60 Q170 40 220 65 L220 100 L0 100Z",
        ]}}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.path
        d="M0 100 Q50 70 100 80 Q150 90 220 75 L220 100Z"
        fill={hillFill2}
        animate={{ d: [
          "M0 100 Q50 70 100 80 Q150 90 220 75 L220 100Z",
          "M0 100 Q50 72 100 78 Q150 88 220 77 L220 100Z",
          "M0 100 Q50 70 100 80 Q150 90 220 75 L220 100Z",
        ]}}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
      />
      <rect x="48" y="62" width="6" height="22" rx="2" fill={isDark ? "#5A4030" : "#8B7355"} />
      <motion.g
        style={{ transformOrigin: "51px 78px" }}
        animate={{ rotate: [-2, 2, -2] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <ellipse cx="51" cy="58" rx="16" ry="18" fill={treeFill}  opacity="0.85" />
        <ellipse cx="51" cy="52" rx="12" ry="14" fill={treeFill2} opacity="0.95" />
      </motion.g>
    </>
  );
}

function DawnScene({ isDark }: { isDark: boolean }) {
  const skyColor = isDark ? "#2A1A28" : "#FFD6B0";
  return (
    <svg width="100%" viewBox="0 0 220 104" fill="none" style={{ display: "block" }}>
      <SceneBase hillFill={isDark ? "#2A2030" : "#E8C4A0"} hillFill2={isDark ? "#1E2820" : "#C8A870"} treeFill={isDark ? "#2A4030" : "#8BAD6B"} treeFill2={isDark ? "#1E3020" : "#6BAD8F"} isDark={isDark} />
      {/* Rising sun on horizon */}
      <motion.circle cx="170" cy="78" r="22" fill="#FF9940"
        animate={{ opacity: [0.2, 0.4, 0.2], cy: [78, 76, 78] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle cx="170" cy="72" r="16" fill="#FFB050" opacity="0.9"
        animate={{ cy: [72, 70, 72] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Horizon glow */}
      <motion.ellipse cx="170" cy="84" rx="40" ry="8" fill="#FF9940"
        animate={{ opacity: [0.25, 0.5, 0.25], rx: [40, 50, 40] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Pink clouds */}
      <motion.g animate={{ x: [-4, 4, -4], y: [0, -2, 0] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}>
        <ellipse cx="60" cy="22" rx="22" ry="10" fill="#FFAAB0" opacity="0.65" />
        <ellipse cx="45" cy="26" rx="14" ry="8"  fill="#FFAAB0" opacity="0.55" />
        <ellipse cx="78" cy="25" rx="12" ry="7"  fill="#FFB4C0" opacity="0.55" />
      </motion.g>
      <motion.g animate={{ x: [3, -3, 3], y: [-1, 2, -1] }} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}>
        <ellipse cx="128" cy="16" rx="18" ry="8" fill="#FFAAB0" opacity="0.5" />
        <ellipse cx="116" cy="19" rx="12" ry="6" fill="#FFB4C0" opacity="0.45" />
      </motion.g>
    </svg>
  );
}

function DayScene({ isDark }: { isDark: boolean }) {
  return (
    <svg width="100%" viewBox="0 0 220 104" fill="none" style={{ display: "block" }}>
      <SceneBase hillFill={isDark ? "#1A2E1A" : "#C8DFC8"} hillFill2={isDark ? "#1A2E1A" : "#8FBC8F"} treeFill={isDark ? "#3A6030" : "#6BAD6B"} treeFill2={isDark ? "#2A5020" : "#8FBC8F"} isDark={isDark} />
      {/* Sun glow */}
      <motion.circle cx="170" cy="28" r="23" fill="#F5D878"
        animate={{ opacity: [0.15, 0.32, 0.15], r: [23, 26, 23] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle cx="170" cy="28" r="18" fill="#F5D878" opacity="0.85" />
      <circle cx="170" cy="28" r="13" fill="#F7E49A" opacity="0.95" />
      {/* Spinning rays */}
      <motion.g style={{ transformOrigin: "170px 28px" }} animate={{ rotate: 360 }} transition={{ duration: 24, repeat: Infinity, ease: "linear" }}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => {
          const rad = (deg * Math.PI) / 180;
          return <line key={i} x1={170 + Math.cos(rad) * 21} y1={28 + Math.sin(rad) * 21} x2={170 + Math.cos(rad) * 27} y2={28 + Math.sin(rad) * 27} stroke="#F5D878" strokeWidth="2.5" strokeLinecap="round" opacity="0.75" />;
        })}
      </motion.g>
      {/* Clouds */}
      <motion.g animate={{ x: [-3, 3, -3], y: [0, -2, 0] }} transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}>
        <ellipse cx="60" cy="22" rx="22" ry="10" fill={isDark ? "#2A352A" : "#fff"} opacity="0.8" />
        <ellipse cx="45" cy="26" rx="14" ry="8"  fill={isDark ? "#2A352A" : "#fff"} opacity="0.7" />
        <ellipse cx="78" cy="25" rx="12" ry="7"  fill={isDark ? "#2A352A" : "#fff"} opacity="0.7" />
      </motion.g>
      <motion.g animate={{ x: [2, -2, 2], y: [-1, 2, -1] }} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}>
        <ellipse cx="130" cy="15" rx="18" ry="8" fill={isDark ? "#2A352A" : "#fff"} opacity="0.65" />
        <ellipse cx="118" cy="18" rx="12" ry="6" fill={isDark ? "#2A352A" : "#fff"} opacity="0.6" />
      </motion.g>
    </svg>
  );
}

function EveningScene({ isDark }: { isDark: boolean }) {
  return (
    <svg width="100%" viewBox="0 0 220 104" fill="none" style={{ display: "block" }}>
      <SceneBase hillFill={isDark ? "#1E1428" : "#7A6090"} hillFill2={isDark ? "#1A1030" : "#5A4070"} treeFill={isDark ? "#2A1E40" : "#3A2A60"} treeFill2={isDark ? "#1E1830" : "#4A3870"} isDark={isDark} />
      {/* Setting sun on horizon */}
      <motion.circle cx="160" cy="70" r="26" fill="#FF6030"
        animate={{ opacity: [0.25, 0.45, 0.25], r: [26, 30, 26] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle cx="160" cy="68" r="19" fill="#FF8040" opacity="0.9"
        animate={{ cy: [68, 66, 68] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle cx="160" cy="66" r="13" fill="#FFB060" opacity="0.95"
        animate={{ cy: [66, 64, 66] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Horizon glow */}
      <motion.ellipse cx="160" cy="82" rx="60" ry="10" fill="#FF5020"
        animate={{ opacity: [0.3, 0.55, 0.3], rx: [60, 72, 60] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Orange/purple clouds */}
      <motion.g animate={{ x: [-4, 4, -4], y: [0, -2, 0] }} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}>
        <ellipse cx="55" cy="22" rx="24" ry="11" fill="#C06080" opacity="0.6" />
        <ellipse cx="40" cy="27" rx="15" ry="8"  fill="#A04060" opacity="0.5" />
        <ellipse cx="76" cy="26" rx="13" ry="7"  fill="#C06080" opacity="0.5" />
      </motion.g>
      {/* First star appearing */}
      <motion.circle cx="130" cy="12" r="1.5" fill="#FFE080"
        animate={{ opacity: [0, 1, 0], scale: [0.5, 1.2, 0.5] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        style={{ transformOrigin: "130px 12px" }}
      />
    </svg>
  );
}

function NightScene({ isDark }: { isDark: boolean }) {
  const stars = [
    { cx: 30,  cy: 12, r: 1.2, delay: 0    },
    { cx: 58,  cy: 8,  r: 1.5, delay: 0.6  },
    { cx: 90,  cy: 15, r: 1.0, delay: 1.2  },
    { cx: 110, cy: 6,  r: 1.4, delay: 0.3  },
    { cx: 140, cy: 18, r: 1.1, delay: 1.8  },
    { cx: 155, cy: 8,  r: 1.6, delay: 0.9  },
    { cx: 185, cy: 14, r: 1.2, delay: 1.5  },
    { cx: 200, cy: 5,  r: 1.0, delay: 0.2  },
    { cx: 70,  cy: 30, r: 0.9, delay: 2.1  },
    { cx: 15,  cy: 35, r: 1.1, delay: 0.7  },
  ];
  return (
    <svg width="100%" viewBox="0 0 220 104" fill="none" style={{ display: "block" }}>
      <SceneBase hillFill={isDark ? "#0E1828" : "#1A2840"} hillFill2={isDark ? "#0A1020" : "#0E1828"} treeFill={isDark ? "#0A1A18" : "#152820"} treeFill2={isDark ? "#0E2018" : "#1A3028"} isDark={isDark} />
      {/* Twinkling stars */}
      {stars.map((s, i) => (
        <motion.circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="#E8E8FF"
          animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.3, 0.8] }}
          transition={{ duration: 2.5 + i * 0.3, repeat: Infinity, ease: "easeInOut", delay: s.delay }}
          style={{ transformOrigin: `${s.cx}px ${s.cy}px` }}
        />
      ))}
      {/* Shooting star */}
      <motion.line x1="50" y1="5" x2="80" y2="18" stroke="#fff" strokeWidth="1" strokeLinecap="round"
        animate={{ opacity: [0, 0.8, 0], x1: [50, 70], x2: [80, 100] }}
        transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 8, ease: "easeOut" }}
      />
      {/* Moon glow */}
      <motion.circle cx="170" cy="26" r="22" fill="#C8D8FF"
        animate={{ opacity: [0.15, 0.3, 0.15], r: [22, 25, 22] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* Moon body */}
      <circle cx="170" cy="26" r="17" fill="#E8EEFF" opacity="0.95" />
      {/* Moon crescent shadow */}
      <circle cx="176" cy="23" r="13" fill={isDark ? "#162030" : "#1A2840"} opacity="0.85" />
      {/* Moon surface details */}
      <circle cx="163" cy="20" r="2.5" fill="#D0D8F0" opacity="0.5" />
      <circle cx="158" cy="28" r="1.8" fill="#D0D8F0" opacity="0.4" />
      <circle cx="167" cy="31" r="1.5" fill="#D0D8F0" opacity="0.35" />
      {/* Moon slow drift */}
      <motion.g style={{ transformOrigin: "170px 26px" }}
        animate={{ y: [-1.5, 1.5, -1.5] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Firefly 1 */}
        <motion.circle cx="95" cy="55" r="2" fill="#C8FF80"
          animate={{ opacity: [0, 0.9, 0], x: [0, 6, 12], y: [0, -4, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          style={{ transformOrigin: "95px 55px" }}
        />
        {/* Firefly 2 */}
        <motion.circle cx="120" cy="68" r="1.8" fill="#A0FFCC"
          animate={{ opacity: [0, 0.8, 0], x: [0, -8, -4], y: [0, -6, -2] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          style={{ transformOrigin: "120px 68px" }}
        />
      </motion.g>
      {/* Night cloud (darker, subtle) */}
      <motion.g animate={{ x: [-2, 2, -2], y: [0, -1, 0] }} transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}>
        <ellipse cx="68" cy="38" rx="20" ry="9" fill="#1A2840" opacity="0.6" />
        <ellipse cx="53" cy="42" rx="13" ry="7" fill="#1A2840" opacity="0.5" />
      </motion.g>
    </svg>
  );
}

function SceneIllustration({ hour, isDark }: { hour: number; isDark: boolean }) {
  const scene = getTimeOfDay(hour);
  if (scene === "dawn")    return <DawnScene isDark={isDark} />;
  if (scene === "evening") return <EveningScene isDark={isDark} />;
  if (scene === "night")   return <NightScene isDark={isDark} />;
  return <DayScene isDark={isDark} />;
}

// ── "Why do you feel this way?" sheet ────────────────────────────────────────

const WHY_PROMPTS: Record<MoodType, string> = {
  Happy:   "What's making you feel happy today?",
  Calm:    "What's bringing you this sense of calm?",
  Anxious: "What's on your mind that feels anxious?",
  Stressed:"What's causing you stress right now?",
  Tired:   "What's been draining your energy?",
};

interface WhySheetProps {
  mood: MoodType;
  onSave: (note: string) => void;
  onSkip: () => void;
}

function WhySheet({ mood, onSave, onSkip }: WhySheetProps) {
  const { theme: t } = useTheme();
  const [note, setNote] = useState("");
  const m = moodOptions.find(o => o.label === mood)!;
  const mbg = t.isDark ? m.darkBg : m.bg;

  return (
    <div style={{ position: "absolute", inset: 0, background: t.overlay, zIndex: 60, display: "flex", alignItems: "flex-end" }}>
      <div style={{ width: "100%", background: t.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: "24px 20px 32px", transition: "background 0.4s" }}>
        {/* Drag handle */}
        <div style={{ width: 36, height: 4, borderRadius: 2, background: t.border, margin: "0 auto 20px" }} />

        {/* Mood badge */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div style={{ width: 48, height: 48, borderRadius: 16, background: mbg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <span style={{ fontSize: 28 }}>{m.emoji}</span>
          </div>
          <div>
            <p style={{ color: t.textSubtle, margin: "0 0 2px", fontSize: 12 }}>You're feeling</p>
            <p style={{ color: m.color, margin: 0, fontSize: 18, fontWeight: 700 }}>{mood}</p>
          </div>
        </div>

        <p style={{ color: t.text, margin: "0 0 12px", fontSize: 15, fontWeight: 600 }}>
          {WHY_PROMPTS[mood]}
        </p>

        <textarea
          autoFocus
          placeholder="Write freely… this stays private."
          value={note}
          onChange={e => setNote(e.target.value)}
          style={{
            width: "100%", minHeight: 110, padding: "14px", borderRadius: 14,
            border: `1.5px solid ${note.trim() ? m.color : t.border}`,
            background: note.trim() ? mbg : t.inputBg,
            color: t.text, fontSize: 14, lineHeight: 1.6,
            resize: "none", outline: "none", fontFamily: "inherit",
            boxSizing: "border-box", transition: "border-color 0.2s, background 0.2s",
          }}
        />

        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
          <button onClick={onSkip}
            style={{ flex: 1, padding: "13px", borderRadius: 14, border: `1.5px solid ${t.border}`, background: t.bgSecondary, color: t.textMuted, fontSize: 14, fontWeight: 500, cursor: "pointer" }}>
            Skip
          </button>
          <button onClick={() => onSave(note.trim())}
            style={{ flex: 2, padding: "13px", borderRadius: 14, border: "none", background: `linear-gradient(135deg, ${m.color}, ${m.color}CC)`, color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", boxShadow: `0 4px 14px ${m.color}44` }}>
            Save Note
          </button>
        </div>
      </div>
    </div>
  );
}

export function HomeScreen({ userId, userName, avatarUrl, onNavigateToEmotion }: { userId: string; userName: string; avatarUrl?: string | null; onNavigateToEmotion?: () => void }) {
  const { theme: t } = useTheme();
  const [selectedMood, setSelectedMood] = useState<Mood | null>(null);
  const [showWhySheet, setShowWhySheet] = useState(false);
  const [logState, setLogState] = useState<LogState>("idle");
  const [logError, setLogError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [chartLoading, setChartLoading] = useState(true);
  const [showAllSessions, setShowAllSessions] = useState(false);

  const hour = new Date().getHours();
  const greeting =
    hour >= 5  && hour < 7  ? "Good dawn"
    : hour >= 7  && hour < 12 ? "Good morning"
    : hour >= 12 && hour < 17 ? "Good afternoon"
    : hour >= 17 && hour < 21 ? "Good evening"
    : "Good night";

  const greetingEmoji =
    hour >= 5  && hour < 7  ? "🌅"
    : hour >= 7  && hour < 17 ? "☀️"
    : hour >= 17 && hour < 21 ? "🌇"
    : "🌙";
  const firstName = userName.split(" ")[0] || "there";

  const refreshChart = () =>
    getMoodLogs(userId, 7).then(logs => setChartData(buildChartData(logs)));

  useEffect(() => {
    getMoodLogs(userId, 7).then(logs => { setChartData(buildChartData(logs)); setChartLoading(false); });
  }, [userId]);

  // Step 1 — "Log Mood" opens the Why sheet
  const handleLogMoodClick = () => {
    if (!selectedMood || logState === "loading") return;
    setShowWhySheet(true);
  };

  // Step 2 — sheet Save / Skip calls Supabase
  const handleSaveWithNote = async (note: string) => {
    if (!selectedMood) return;
    setShowWhySheet(false);
    setLogState("loading"); setLogError(null);
    const { error } = await logMood(userId, selectedMood, note);
    if (error) {
      setLogState("error"); setLogError(error);
      setTimeout(() => setLogState("idle"), 3000);
    } else {
      setLogState("success");
      refreshChart();
      setTimeout(() => { setLogState("idle"); setSelectedMood(null); }, 2500);
    }
  };

  const handleToggle = (id: number) => {
    setPlayingId(prev => {
      // Only count as a new "session done" when starting (not when pausing)
      if (prev !== id) recordSessionPlay(userId);
      return prev === id ? null : id;
    });
  };

  if (showAllSessions) return <AllSessionsView playingId={playingId} onToggle={handleToggle} onBack={() => setShowAllSessions(false)} />;

  const moodBtnLabel = logState === "loading" ? "Saving…" : logState === "success" ? "✓ Mood Logged!" : logState === "error" ? "⚠ Retry?" : "Log Mood";
  const moodBtnBg = !selectedMood ? t.border : logState === "success" ? "#4CAF50" : logState === "error" ? "#e57373" : "linear-gradient(135deg, #6BAD6B, #8FBC8F)";

  return (
    <div style={{ backgroundColor: t.bg, minHeight: "100%", paddingBottom: 24, transition: "background 0.4s", position: "relative" }}>
      {/* Why do you feel this way? sheet */}
      {showWhySheet && selectedMood && (
        <WhySheet
          mood={selectedMood}
          onSave={handleSaveWithNote}
          onSkip={() => handleSaveWithNote("")}
        />
      )}
      <div style={{
        background: (() => {
          const tod = getTimeOfDay(hour);
          const isNight = tod === "night";

          // Light mode + night → dark purple gradient → transparent cream
          if (isNight && !t.isDark)
            return "linear-gradient(175deg, #1A1A3A 0%, #2A1A48 25%, #3D2060 45%, rgba(250,240,245,0.6) 80%, rgba(250,248,245,0) 100%)";

          // Dark mode + daytime (dawn/day/evening) → scene-colour glow → transparent dark
          if (t.isDark && !isNight) {
            if (tod === "dawn")    return "linear-gradient(175deg, rgba(200,100,50,0.55) 0%, rgba(180,80,40,0.35) 30%, rgba(20,23,20,0) 75%)";
            if (tod === "evening") return "linear-gradient(175deg, rgba(160,60,80,0.55) 0%, rgba(100,40,100,0.35) 30%, rgba(20,23,20,0) 75%)";
            /* day */              return "linear-gradient(175deg, rgba(80,140,80,0.50) 0%, rgba(60,110,60,0.30) 35%, rgba(20,23,20,0) 75%)";
          }

          // All other cases → normal theme gradient
          return `linear-gradient(160deg, ${t.headerStart} 0%, ${t.headerMid} 55%, ${t.headerEnd} 100%)`;
        })(),
        padding: "28px 20px 24px", borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
      }}>
        {(() => {
          const tod = getTimeOfDay(hour);
          const isNightLight  = tod === "night" && !t.isDark;
          const isDarkDaytime = t.isDark && tod !== "night";

          // Night + light mode → lavender text on dark header
          // Dark mode + daytime → slightly brightened text so it reads on the tinted dark bg
          const headingColor = isNightLight  ? "#E8E0FF"
            : isDarkDaytime  ? "#D8F0D8"
            : t.text;
          const subColor = isNightLight  ? "rgba(200,190,230,0.8)"
            : isDarkDaytime  ? "rgba(180,220,180,0.7)"
            : t.textMuted;
          const quoteColor = isNightLight  ? "#A89FCC"
            : isDarkDaytime  ? "#8FCC8F"
            : "#6BAD6B";
          return (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <p style={{ color: subColor, margin: 0, fontSize: 13 }}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
                <h1 style={{ color: headingColor, margin: "4px 0 0", fontSize: 22, fontWeight: 600 }}>{greeting}, {firstName} {greetingEmoji}</h1>
                <p style={{ color: quoteColor, margin: "6px 0 0", fontSize: 13, fontStyle: "italic" }}>"Every day is a fresh beginning."</p>
              </div>
              <div style={{ width: 44, height: 44, borderRadius: 22, background: "linear-gradient(135deg, #6BAD6B, #7AA8C4)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 18, fontWeight: 700, flexShrink: 0, overflow: "hidden", boxShadow: "0 2px 10px rgba(107,173,107,0.4)" }}>
                {avatarUrl
                  ? <img src={avatarUrl} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                  : firstName[0]?.toUpperCase()}
              </div>
            </div>
          );
        })()}
        {/* Time-aware animated illustration — full width */}
        <div style={{ marginTop: 20, marginLeft: -20, marginRight: -20 }}>
          <SceneIllustration hour={hour} isDark={t.isDark} />
        </div>
      </div>

      <div style={{ padding: "0 16px" }}>
        {/* Mood Tracker */}
        <div style={{ background: t.card, borderRadius: 20, padding: "18px 16px", marginTop: 16, boxShadow: `0 2px 16px ${t.shadow}`, transition: "background 0.4s" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <h2 style={{ color: t.text, margin: 0, fontSize: 16, fontWeight: 600 }}>How are you feeling?</h2>
            {logState === "success" && <span style={{ display: "flex", alignItems: "center", gap: 4, color: "#6BAD6B", fontSize: 11, fontWeight: 500, background: t.isDark ? "#1A2E1A" : "#E8F5E8", padding: "3px 10px", borderRadius: 20 }}><Wifi size={11} /> Synced</span>}
            {logState === "error"   && <span style={{ display: "flex", alignItems: "center", gap: 4, color: "#C47A7A", fontSize: 11, background: t.isDark ? "#2A1515" : "#FAE8E8", padding: "3px 10px", borderRadius: 20 }}><WifiOff size={11} /> Error</span>}
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "space-between" }}>
            {moodOptions.map(m => {
              const isSel = selectedMood === m.label;
              const mbg = isSel ? (t.isDark ? m.darkBg : m.bg) : t.cardAlt;
              return (
                <button key={m.label} onClick={() => { setSelectedMood(m.label); setLogState("idle"); }}
                  style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "10px 4px", borderRadius: 16, border: "2px solid", borderColor: isSel ? m.color : "transparent", background: mbg, cursor: "pointer", transition: "all 0.18s ease", transform: isSel ? "scale(1.06)" : "scale(1)" }}>
                  <span style={{ fontSize: 26 }}>{m.emoji}</span>
                  <span style={{ fontSize: 10, color: isSel ? m.color : t.textMuted, fontWeight: 500 }}>{m.label}</span>
                </button>
              );
            })}
          </div>
          {logError && <p style={{ color: "#C47A7A", fontSize: 11, margin: "8px 0 0", textAlign: "center" }}>{logError}</p>}
          <button onClick={handleLogMoodClick} disabled={!selectedMood || logState === "loading"}
            style={{ width: "100%", marginTop: 14, padding: "13px", borderRadius: 14, border: "none", cursor: selectedMood && logState !== "loading" ? "pointer" : "not-allowed", background: moodBtnBg, color: selectedMood ? "#fff" : t.textSubtle, fontSize: 14, fontWeight: 600, transition: "all 0.2s ease", boxShadow: selectedMood && logState !== "error" ? "0 4px 14px rgba(107,173,107,0.35)" : "none" }}>
            {moodBtnLabel}
          </button>
        </div>

        {/* Mindfulness Sessions */}
        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, padding: "0 2px" }}>
            <h2 style={{ color: t.text, margin: 0, fontSize: 16, fontWeight: 600 }}>Mindfulness Sessions</h2>
            <button onClick={() => setShowAllSessions(true)} style={{ background: t.isDark ? "#1A2E1A" : "#E8F5E8", border: "none", cursor: "pointer", color: "#6BAD6B", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 2, padding: "4px 10px", borderRadius: 10 }}>
              See all ({ALL_SESSIONS.length})
            </button>
          </div>
          {playingId && (
            <div style={{ background: t.isDark ? "#1A2E1A" : "linear-gradient(135deg, #E8F5E8, #E3F1F8)", borderRadius: 12, padding: "8px 14px", marginBottom: 10, display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 7, height: 7, borderRadius: 4, background: "#6BAD6B" }} />
              <p style={{ color: t.text, margin: 0, fontSize: 12, fontWeight: 500 }}>Now playing: {ALL_SESSIONS.find(s => s.id === playingId)?.title}</p>
            </div>
          )}
          <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 8, scrollbarWidth: "none" }}>
            {ALL_SESSIONS.slice(0, 5).map(s => <SessionCard key={s.id} session={s} isPlaying={playingId === s.id} onToggle={() => handleToggle(s.id)} />)}
          </div>
        </div>

        {/* Emotional Trends — tap to open Emotion tab */}
        <button
          onClick={onNavigateToEmotion}
          style={{ display: "block", width: "100%", background: t.card, borderRadius: 20, padding: "18px 16px", marginTop: 20, boxShadow: `0 2px 16px ${t.shadow}`, transition: "background 0.4s, box-shadow 0.2s", border: "none", cursor: "pointer", textAlign: "left" }}
          onMouseEnter={e => (e.currentTarget.style.boxShadow = `0 4px 24px ${t.shadow}`)}
          onMouseLeave={e => (e.currentTarget.style.boxShadow = `0 2px 16px ${t.shadow}`)}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <h2 style={{ color: t.text, margin: 0, fontSize: 16, fontWeight: 600 }}>Emotional Trends</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ color: t.textMuted, fontSize: 11, background: t.bgSecondary, padding: "3px 10px", borderRadius: 20 }}>Past 7 Days</span>
              <span style={{ color: t.primary, fontSize: 11, fontWeight: 600 }}>Details →</span>
            </div>
          </div>
          <p style={{ color: t.textMuted, margin: "4px 0 12px", fontSize: 12 }}>Tap to see full breakdown</p>
          {chartLoading
            ? <div style={{ height: 130, display: "flex", alignItems: "center", justifyContent: "center" }}><p style={{ color: t.textSubtle, fontSize: 12 }}>Loading…</p></div>
            : <MoodChart data={chartData} />}
          <div style={{ display: "flex", justifyContent: "center", gap: 14, marginTop: 10 }}>
            {["Low", "Fair", "Okay", "Good", "Great"].map((l, i) => (
              <div key={`leg-${l}`} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <div style={{ width: 6, height: 6, borderRadius: 3, background: i < 2 ? "#F5A0A0" : i < 3 ? "#F5D878" : "#6BAD6B" }} />
                <span style={{ fontSize: 10, color: t.textSubtle }}>{l}</span>
              </div>
            ))}
          </div>
        </button>

        {/* Daily Tip */}
        <div style={{ background: "linear-gradient(135deg, #6BAD6B, #8FBC8F)", borderRadius: 20, padding: "16px 18px", marginTop: 16, boxShadow: "0 4px 16px rgba(107,173,107,0.3)" }}>
          <p style={{ color: "rgba(255,255,255,0.8)", margin: "0 0 4px", fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: 1 }}>Daily Tip</p>
          <p style={{ color: "#fff", margin: 0, fontSize: 14, lineHeight: 1.5 }}>Try the 4-7-8 breathing technique: inhale for 4s, hold for 7s, exhale for 8s. Reduces anxiety instantly.</p>
        </div>
      </div>
    </div>
  );
}
