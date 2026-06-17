import { useState, useEffect } from "react";
import { getMoodLogs, type MoodLog, type MoodType } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";
import { Calendar, TrendingUp, TrendingDown, Minus } from "lucide-react";

// ── Types & constants ─────────────────────────────────────────────────────────

const MOOD_META: Record<MoodType, { emoji: string; color: string; bg: string; darkBg: string; score: number; label: string }> = {
  Happy:   { emoji: "😊", color: "#6BAD6B", bg: "#E8F5E8", darkBg: "#1A2E1A", score: 5, label: "Happy"   },
  Calm:    { emoji: "😌", color: "#7AA8C4", bg: "#E3F1F8", darkBg: "#162030", score: 4, label: "Calm"    },
  Anxious: { emoji: "😰", color: "#C4A857", bg: "#FAF3DC", darkBg: "#2A2210", score: 2, label: "Anxious" },
  Stressed:{ emoji: "😤", color: "#C47A7A", bg: "#FAE8E8", darkBg: "#2A1515", score: 1, label: "Stressed"},
  Tired:   { emoji: "😴", color: "#9A8FC4", bg: "#EEE8FA", darkBg: "#1E1830", score: 2, label: "Tired"   },
};

const SCORE_LABELS = ["", "Low", "Fair", "Okay", "Good", "Great"];
const RANGES = ["7 days", "14 days", "30 days"] as const;
type Range = typeof RANGES[number];
const RANGE_DAYS: Record<Range, number> = { "7 days": 7, "14 days": 14, "30 days": 30 };

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

// ── Chart helpers ─────────────────────────────────────────────────────────────

interface ChartPoint { label: string; score: number; date: Date; hasData: boolean; }

function buildPoints(logs: MoodLog[], days: number): ChartPoint[] {
  const today = new Date();
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (days - 1 - i));
    const dayLogs = logs.filter(l => new Date(l.created_at).toDateString() === d.toDateString());
    const avg = dayLogs.length
      ? dayLogs.reduce((s, l) => s + MOOD_META[l.mood_type].score, 0) / dayLogs.length
      : 0;
    const label = days <= 7
      ? ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()]
      : d.getDate() === 1 || i === 0
        ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : String(d.getDate());
    return { label, score: Math.round(avg), date: d, hasData: dayLogs.length > 0 };
  });
}

// ── Detailed line chart (SVG) ─────────────────────────────────────────────────

function DetailChart({ points, days }: { points: ChartPoint[]; days: number }) {
  const { theme: t } = useTheme();
  const [hovered, setHovered] = useState<number | null>(null);
  const W = 330, H = 160, padL = 26, padR = 10, padT = 14, padB = 28;
  const iW = W - padL - padR, iH = H - padT - padB;

  const step = iW / Math.max(points.length - 1, 1);
  const pts = points.map((p, i) => ({
    x: padL + i * step,
    y: p.hasData ? padT + iH - ((p.score - 1) / 4) * iH : padT + iH / 2,
    ...p, i,
  }));

  const validPts = pts.filter(p => p.hasData);
  const polyline = validPts.map(p => `${p.x},${p.y}`).join(" ");
  const areaPath = validPts.length > 1
    ? `M${validPts[0].x},${padT + iH} ` + validPts.map(p => `L${p.x},${p.y}`).join(" ") + ` L${validPts[validPts.length - 1].x},${padT + iH} Z`
    : "";

  // Show fewer x-axis labels when many points
  const labelEvery = days <= 7 ? 1 : days <= 14 ? 2 : 5;

  return (
    <svg width={W} height={H} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id="detailGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6BAD6B" stopOpacity={t.isDark ? 0.35 : 0.2} />
          <stop offset="100%" stopColor="#6BAD6B" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {[1, 2, 3, 4, 5].map(tick => {
        const y = padT + iH - ((tick - 1) / 4) * iH;
        return (
          <g key={`g-${tick}`}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={t.border} strokeWidth={1} strokeDasharray="3 3" />
            <text x={padL - 4} y={y + 4} textAnchor="end" fontSize={8} fill={t.textSubtle}>{tick}</text>
          </g>
        );
      })}

      {/* Area + line */}
      {areaPath && <path d={areaPath} fill="url(#detailGrad)" />}
      {validPts.length > 1 && (
        <polyline points={polyline} fill="none" stroke="#6BAD6B" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      )}

      {/* Points */}
      {pts.map(p => (
        <g key={`pt-${p.i}`} onMouseEnter={() => setHovered(p.i)} onMouseLeave={() => setHovered(null)}
          onClick={() => setHovered(hovered === p.i ? null : p.i)} style={{ cursor: "pointer" }}>
          {/* Hit area */}
          <rect x={p.x - 10} y={padT} width={20} height={iH} fill="transparent" />

          {p.hasData && (
            <circle cx={p.x} cy={p.y} r={hovered === p.i ? 6 : 4}
              fill="#6BAD6B" stroke={t.card} strokeWidth={2} />
          )}
          {!p.hasData && (
            <circle cx={p.x} cy={padT + iH / 2} r={2.5}
              fill={t.border} />
          )}

          {/* X label */}
          {p.i % labelEvery === 0 && (
            <text x={p.x} y={H - 4} textAnchor="middle" fontSize={9} fill={t.textSubtle}>{p.label}</text>
          )}

          {/* Tooltip */}
          {hovered === p.i && p.hasData && (
            <g>
              <rect x={p.x - 32} y={p.y - 36} width={64} height={24} rx={7}
                fill={t.isDark ? "#DFF0DF" : "#2A3A2A"} />
              <text x={p.x} y={p.y - 20} textAnchor="middle" fontSize={11}
                fill={t.isDark ? "#1A1D1A" : "#fff"} fontWeight="700">
                {SCORE_LABELS[p.score]}
              </text>
              <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize={9}
                fill={t.isDark ? "#3D5A3D" : "rgba(255,255,255,0.7)"}>
                {p.label}
              </text>
            </g>
          )}
          {hovered === p.i && !p.hasData && (
            <g>
              <rect x={p.x - 28} y={padT + iH / 2 - 28} width={56} height={20} rx={6}
                fill={t.bgSecondary} />
              <text x={p.x} y={padT + iH / 2 - 14} textAnchor="middle" fontSize={10}
                fill={t.textMuted}>No data</text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

// ── Mood distribution bar ─────────────────────────────────────────────────────

function MoodDistribution({ logs }: { logs: MoodLog[] }) {
  const { theme: t } = useTheme();
  const total = logs.length;
  if (total === 0) return null;

  const counts = Object.keys(MOOD_META).map(m => ({
    mood: m as MoodType,
    count: logs.filter(l => l.mood_type === m).length,
    ...MOOD_META[m as MoodType],
  })).sort((a, b) => b.count - a.count);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {counts.map(({ mood, count, emoji, color, bg, darkBg, label }) => {
        if (count === 0) return null;
        const pct = Math.round((count / total) * 100);
        const mbg = t.isDark ? darkBg : bg;
        return (
          <div key={mood}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 5 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 18 }}>{emoji}</span>
                <span style={{ color: t.text, fontSize: 13, fontWeight: 500 }}>{label}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: t.textMuted, fontSize: 12 }}>{count}×</span>
                <span style={{ background: mbg, color, fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20 }}>{pct}%</span>
              </div>
            </div>
            <div style={{ height: 8, background: t.border, borderRadius: 4, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 4, transition: "width 0.6s ease" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Trend indicator ───────────────────────────────────────────────────────────

function TrendBadge({ logs }: { logs: MoodLog[] }) {
  const { theme: t } = useTheme();
  if (logs.length < 2) return null;

  const half = Math.floor(logs.length / 2);
  const recent = logs.slice(0, half);
  const older  = logs.slice(half);

  const avg = (arr: MoodLog[]) => arr.reduce((s, l) => s + MOOD_META[l.mood_type].score, 0) / arr.length;
  const diff = avg(recent) - avg(older);

  const { Icon, color, label, bg } =
    diff > 0.3  ? { Icon: TrendingUp,   color: "#6BAD6B", bg: t.isDark ? "#1A2E1A" : "#E8F5E8", label: "Improving" }
    : diff < -0.3 ? { Icon: TrendingDown, color: "#C47A7A", bg: t.isDark ? "#2A1515" : "#FAE8E8", label: "Declining"  }
    : { Icon: Minus,        color: "#7AA8C4", bg: t.isDark ? "#162030" : "#E3F1F8", label: "Stable"    };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, background: bg, padding: "6px 12px", borderRadius: 20 }}>
      <Icon size={14} color={color} />
      <span style={{ color, fontSize: 12, fontWeight: 600 }}>{label}</span>
    </div>
  );
}

// ── Emotion Screen ────────────────────────────────────────────────────────────

export function EmotionScreen({ userId }: { userId: string }) {
  const { theme: t } = useTheme();
  const [range, setRange] = useState<Range>("7 days");
  const [logs, setLogs] = useState<MoodLog[]>([]);
  const [loading, setLoading] = useState(true);

  const days = RANGE_DAYS[range];

  useEffect(() => {
    setLoading(true);
    getMoodLogs(userId, days).then(data => {
      setLogs(data);
      setLoading(false);
    });
  }, [userId, days]);

  const points = buildPoints(logs, days);

  // Stats
  const avgScore = logs.length
    ? logs.reduce((s, l) => s + MOOD_META[l.mood_type].score, 0) / logs.length
    : 0;
  const bestMood = logs.length
    ? Object.entries(
        logs.reduce((acc, l) => { acc[l.mood_type] = (acc[l.mood_type] || 0) + 1; return acc; }, {} as Record<string, number>)
      ).sort((a, b) => b[1] - a[1])[0]?.[0] as MoodType
    : null;
  const streak = (() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let count = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      if (logs.some(l => new Date(l.created_at).toDateString() === d.toDateString())) count++;
      else if (i > 0) break;
    }
    return count;
  })();

  return (
    <div style={{ backgroundColor: t.bg, minHeight: "100%", paddingBottom: 24, transition: "background 0.4s" }}>
      {/* Header */}
      <div style={{ background: `linear-gradient(160deg, ${t.isDark ? "#1A2E1A" : "#E8F5E8"} 0%, ${t.headerMid} 60%, ${t.headerEnd} 100%)`, padding: "28px 20px 20px", borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p style={{ color: t.textMuted, margin: "0 0 4px", fontSize: 13 }}>Your emotional journey</p>
            <h1 style={{ color: t.text, margin: 0, fontSize: 24, fontWeight: 700 }}>Emotions</h1>
          </div>
          {logs.length > 0 && <TrendBadge logs={[...logs].reverse()} />}
        </div>

        {/* Range selector */}
        <div style={{ display: "flex", gap: 8, marginTop: 16, background: t.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", borderRadius: 12, padding: 4 }}>
          {RANGES.map(r => (
            <button key={r} onClick={() => setRange(r)}
              style={{ flex: 1, padding: "7px 0", borderRadius: 9, border: "none", cursor: "pointer", fontSize: 12, fontWeight: range === r ? 600 : 400, background: range === r ? t.card : "transparent", color: range === r ? t.primary : t.textMuted, boxShadow: range === r ? `0 1px 6px ${t.shadow}` : "none", transition: "all 0.18s" }}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "16px 16px 0" }}>
        {/* Stat pills */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
          {[
            { label: "Avg Mood",    value: logs.length ? SCORE_LABELS[Math.round(avgScore)] : "—",           sub: `${logs.length} logs`             },
            { label: "Best Mood",   value: bestMood ? MOOD_META[bestMood].emoji : "—",                        sub: bestMood ?? "No data"              },
            { label: "Check-in Streak", value: streak > 0 ? `${streak}d` : "—",                              sub: streak > 0 ? "in a row" : "Start today" },
          ].map(s => (
            <div key={s.label} style={{ background: t.card, borderRadius: 16, padding: "14px 10px", textAlign: "center", boxShadow: `0 2px 8px ${t.shadow}`, transition: "background 0.4s" }}>
              <p style={{ color: t.text, margin: "0 0 2px", fontSize: 20, fontWeight: 700 }}>{s.value}</p>
              <p style={{ color: t.textMuted, margin: "0 0 1px", fontSize: 10, fontWeight: 500 }}>{s.label}</p>
              <p style={{ color: t.textSubtle, margin: 0, fontSize: 9 }}>{s.sub}</p>
            </div>
          ))}
        </div>

        {/* Chart */}
        <div style={{ background: t.card, borderRadius: 20, padding: "18px 14px 14px", marginBottom: 16, boxShadow: `0 2px 14px ${t.shadow}`, transition: "background 0.4s" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <h2 style={{ color: t.text, margin: 0, fontSize: 15, fontWeight: 600 }}>Mood Over Time</h2>
            <div style={{ display: "flex", gap: 10 }}>
              {["Low","Fair","Okay","Good","Great"].map((l, i) => (
                <div key={l} style={{ display: "flex", alignItems: "center", gap: 3 }}>
                  <div style={{ width: 5, height: 5, borderRadius: "50%", background: i < 1 ? "#C47A7A" : i < 2 ? "#C4A857" : i < 3 ? "#7AA8C4" : "#6BAD6B" }} />
                  <span style={{ fontSize: 8, color: t.textSubtle }}>{l}</span>
                </div>
              ))}
            </div>
          </div>
          {loading ? (
            <div style={{ height: 160, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <p style={{ color: t.textSubtle, fontSize: 12 }}>Loading…</p>
            </div>
          ) : (
            <DetailChart points={points} days={days} />
          )}
          <p style={{ color: t.textSubtle, fontSize: 10, textAlign: "center", margin: "8px 0 0" }}>
            Tap a point for details · Empty circles = no check-in that day
          </p>
        </div>

        {/* Distribution */}
        <div style={{ background: t.card, borderRadius: 20, padding: "18px 16px", marginBottom: 16, boxShadow: `0 2px 14px ${t.shadow}`, transition: "background 0.4s" }}>
          <h2 style={{ color: t.text, margin: "0 0 14px", fontSize: 15, fontWeight: 600 }}>Mood Distribution</h2>
          {loading ? (
            <p style={{ color: t.textSubtle, fontSize: 12, textAlign: "center" }}>Loading…</p>
          ) : logs.length === 0 ? (
            <p style={{ color: t.textSubtle, fontSize: 13, textAlign: "center", padding: "12px 0" }}>No mood logs yet for this period</p>
          ) : (
            <MoodDistribution logs={logs} />
          )}
        </div>

        {/* Recent logs */}
        <div style={{ background: t.card, borderRadius: 20, padding: "18px 16px", boxShadow: `0 2px 14px ${t.shadow}`, transition: "background 0.4s" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <h2 style={{ color: t.text, margin: 0, fontSize: 15, fontWeight: 600 }}>Recent Check-ins</h2>
            <span style={{ background: t.bgSecondary, color: t.textMuted, fontSize: 11, padding: "3px 10px", borderRadius: 20 }}>{logs.length} total</span>
          </div>
          {loading ? (
            <p style={{ color: t.textSubtle, fontSize: 12, textAlign: "center" }}>Loading…</p>
          ) : logs.length === 0 ? (
            <div style={{ textAlign: "center", padding: "16px 0" }}>
              <p style={{ fontSize: 28, margin: "0 0 8px" }}>🌱</p>
              <p style={{ color: t.textSubtle, fontSize: 13, margin: 0 }}>Log your first mood on the Home screen</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[...logs].reverse().slice(0, 10).map((log, i) => {
                const m = MOOD_META[log.mood_type];
                const mbg = t.isDark ? m.darkBg : m.bg;
                return (
                  <div key={`log-${i}`} style={{ background: t.bgSecondary, borderRadius: 14, overflow: "hidden" }}>
                    {/* Main row */}
                    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px" }}>
                      <div style={{ width: 38, height: 38, borderRadius: 12, background: mbg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <span style={{ fontSize: 20 }}>{m.emoji}</span>
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ color: t.text, margin: 0, fontSize: 13, fontWeight: 600 }}>{m.label}</p>
                        <p style={{ color: t.textSubtle, margin: 0, fontSize: 11 }}>
                          <Calendar size={9} style={{ display: "inline", marginRight: 3 }} />
                          {formatDate(log.created_at)} · {formatTime(log.created_at)}
                        </p>
                      </div>
                      <div style={{ background: mbg, color: m.color, fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20 }}>
                        {SCORE_LABELS[m.score]}
                      </div>
                    </div>
                    {/* Note — shown if user filled in "why" */}
                    {log.notes?.trim() && (
                      <div style={{ padding: "8px 12px 12px 62px", borderTop: `1px solid ${t.border}` }}>
                        <p style={{ color: t.textMuted, margin: "0 0 3px", fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.6 }}>Note</p>
                        <p style={{ color: t.text, margin: 0, fontSize: 13, lineHeight: 1.5, fontStyle: "italic" }}>"{log.notes}"</p>
                      </div>
                    )}
                  </div>
                );
              })}
              {logs.length > 10 && (
                <p style={{ color: t.textSubtle, fontSize: 12, textAlign: "center", margin: "4px 0 0" }}>
                  Showing 10 of {logs.length} check-ins
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
