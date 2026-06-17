import { useState, useEffect } from "react";
import { Plus, ChevronLeft, Save, Calendar, Tag, Trash2, Wifi, WifiOff, RefreshCw } from "lucide-react";
import { getJournalEntries, saveJournalEntry, deleteJournalEntry, type JournalEntryRow } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

type JournalMood = "Happy" | "Calm" | "Anxious" | "Stressed" | "Tired";

const moodEmojis: Record<JournalMood, { emoji: string; color: string; bg: string; darkBg: string }> = {
  Happy:   { emoji: "😊", color: "#6BAD6B", bg: "#E8F5E8", darkBg: "#1A2E1A" },
  Calm:    { emoji: "😌", color: "#7AA8C4", bg: "#E3F1F8", darkBg: "#162030" },
  Anxious: { emoji: "😰", color: "#C4A857", bg: "#FAF3DC", darkBg: "#2A2210" },
  Stressed:{ emoji: "😤", color: "#C47A7A", bg: "#FAE8E8", darkBg: "#2A1515" },
  Tired:   { emoji: "😴", color: "#9A8FC4", bg: "#EEE8FA", darkBg: "#1E1830" },
};

const ALL_MOODS: JournalMood[] = ["Happy", "Calm", "Anxious", "Stressed", "Tired"];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

type View = "list" | "detail" | "editor";
type SaveState = "idle" | "loading" | "success" | "error";

export function JournalScreen({ userId }: { userId: string }) {
  const { theme: t } = useTheme();
  const [view, setView] = useState<View>("list");
  const [entries, setEntries] = useState<JournalEntryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<JournalEntryRow | null>(null);
  const [filterMood, setFilterMood] = useState<JournalMood | "All">("All");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newMood, setNewMood] = useState<JournalMood>("Calm");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchEntries = async () => {
    setLoading(true);
    setEntries(await getJournalEntries(userId));
    setLoading(false);
  };

  useEffect(() => { fetchEntries(); }, [userId]);

  const handleSave = async () => {
    if (saveState === "loading") return;
    const title = newTitle.trim() || "Untitled Entry";
    setSaveState("loading"); setSaveError(null);
    const { error } = await saveJournalEntry(userId, title, newContent.trim(), newMood);
    if (error) { setSaveState("error"); setSaveError(error); setTimeout(() => setSaveState("idle"), 3500); return; }
    setSaveState("success");
    await fetchEntries();
    setTimeout(() => { setSaveState("idle"); setView("list"); setNewTitle(""); setNewContent(""); setNewMood("Calm"); }, 1200);
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    const { error } = await deleteJournalEntry(id);
    if (!error) { setEntries(prev => prev.filter(e => e.id !== id)); if (selectedEntry?.id === id) setView("list"); }
    setDeletingId(null);
  };

  const filteredEntries = filterMood === "All" ? entries : entries.filter(e => e.mood_tag === filterMood);
  const saveBtnLabel = saveState === "loading" ? "Saving…" : saveState === "success" ? "✓ Saved!" : saveState === "error" ? "⚠ Retry?" : "Save to Supabase";
  const saveBtnBg = saveState === "success" ? "#4CAF50" : saveState === "error" ? "#e57373" : "linear-gradient(135deg, #6BAD6B, #8FBC8F)";

  // ── Editor ──────────────────────────────────────────────────────────────────
  if (view === "editor") {
    return (
      <div style={{ backgroundColor: t.bg, minHeight: "100%", display: "flex", flexDirection: "column", transition: "background 0.4s" }}>
        <div style={{ background: t.card, padding: "16px 16px 12px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <button onClick={() => setView("list")} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, color: "#6BAD6B" }}>
            <ChevronLeft size={20} /><span style={{ fontSize: 14, fontWeight: 500 }}>Back</span>
          </button>
          <span style={{ color: t.text, fontSize: 15, fontWeight: 600 }}>New Entry</span>
          <div style={{ width: 60 }} />
        </div>
        <div style={{ flex: 1, padding: "16px", display: "flex", flexDirection: "column", gap: 14, overflowY: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Calendar size={14} color={t.textMuted} />
            <span style={{ color: t.textMuted, fontSize: 12 }}>{new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
          </div>
          <input placeholder="Entry title…" value={newTitle} onChange={e => setNewTitle(e.target.value)}
            style={{ border: "none", background: "transparent", outline: "none", color: t.text, fontSize: 20, fontWeight: 600, padding: 0, width: "100%", fontFamily: "inherit" }} />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
              <Tag size={13} color={t.textMuted} />
              <span style={{ color: t.textMuted, fontSize: 12, fontWeight: 500 }}>Tag your mood</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {ALL_MOODS.map(m => {
                const md = moodEmojis[m]; const sel = newMood === m;
                return (
                  <button key={m} onClick={() => setNewMood(m)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 20, border: "1.5px solid", borderColor: sel ? md.color : t.border, background: sel ? (t.isDark ? md.darkBg : md.bg) : t.card, cursor: "pointer", transition: "all 0.15s" }}>
                    <span style={{ fontSize: 16 }}>{md.emoji}</span>
                    <span style={{ fontSize: 12, color: sel ? md.color : t.textMuted, fontWeight: 500 }}>{m}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ height: 1, background: t.border }} />
          <textarea placeholder="What's on your mind today? Write freely, this is your safe space…" value={newContent} onChange={e => setNewContent(e.target.value)}
            style={{ border: "none", background: "transparent", outline: "none", color: t.text, fontSize: 15, lineHeight: 1.7, resize: "none", width: "100%", minHeight: 200, padding: 0, fontFamily: "inherit" }} />
        </div>
        <div style={{ padding: "12px 16px 20px", background: t.card, borderTop: `1px solid ${t.border}` }}>
          {saveError && <p style={{ color: "#C47A7A", fontSize: 12, margin: "0 0 8px", display: "flex", alignItems: "center", gap: 5 }}><WifiOff size={12} /> {saveError}</p>}
          {saveState === "success" && <p style={{ color: "#6BAD6B", fontSize: 12, margin: "0 0 8px", display: "flex", alignItems: "center", gap: 5 }}><Wifi size={12} /> Saved to journal_entries</p>}
          <button onClick={handleSave} disabled={saveState === "loading"}
            style={{ width: "100%", padding: "14px", borderRadius: 16, border: "none", cursor: saveState === "loading" ? "not-allowed" : "pointer", background: saveBtnBg, color: "#fff", fontSize: 15, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: saveState !== "error" ? "0 4px 16px rgba(107,173,107,0.35)" : "none", transition: "all 0.2s" }}>
            <Save size={16} />{saveBtnLabel}
          </button>
        </div>
      </div>
    );
  }

  // ── Detail ──────────────────────────────────────────────────────────────────
  if (view === "detail" && selectedEntry) {
    const mood = (selectedEntry.mood_tag as JournalMood) || "Calm";
    const md = moodEmojis[mood] || moodEmojis.Calm;
    const mbg = t.isDark ? md.darkBg : md.bg;
    return (
      <div style={{ backgroundColor: t.bg, minHeight: "100%", display: "flex", flexDirection: "column", transition: "background 0.4s" }}>
        <div style={{ background: t.card, padding: "16px 16px 12px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <button onClick={() => setView("list")} style={{ background: "none", border: "none", cursor: "pointer", color: "#6BAD6B", display: "flex", alignItems: "center" }}><ChevronLeft size={22} /></button>
          <span style={{ color: t.text, fontSize: 15, fontWeight: 600 }}>Journal Entry</span>
          <button onClick={() => handleDelete(selectedEntry.id)} disabled={deletingId === selectedEntry.id}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#C47A7A", padding: 4 }}><Trash2 size={18} /></button>
        </div>
        <div style={{ flex: 1, padding: 20, overflowY: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <p style={{ color: t.textMuted, fontSize: 12, margin: 0 }}>{formatDate(selectedEntry.created_at)}</p>
            <span style={{ background: mbg, color: md.color, fontSize: 12, fontWeight: 500, padding: "4px 12px", borderRadius: 20 }}>{md.emoji} {mood}</span>
          </div>
          <h1 style={{ color: t.text, margin: "0 0 20px", fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{selectedEntry.title}</h1>
          <div style={{ height: 1, background: t.border, marginBottom: 20 }} />
          <p style={{ color: t.textMuted, fontSize: 15, lineHeight: 1.8, margin: 0, whiteSpace: "pre-wrap" }}>{selectedEntry.content}</p>
        </div>
      </div>
    );
  }

  // ── List ────────────────────────────────────────────────────────────────────
  return (
    <div style={{ backgroundColor: t.bg, minHeight: "100%", paddingBottom: 16, transition: "background 0.4s" }}>
      <div style={{ background: `linear-gradient(160deg, ${t.isDark ? "#1E1830" : "#EEE8FA"} 0%, ${t.headerMid} 60%, ${t.headerEnd} 100%)`, padding: "28px 20px 20px", borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p style={{ color: t.textMuted, margin: "0 0 4px", fontSize: 13 }}>Your private space</p>
            <h1 style={{ color: t.text, margin: 0, fontSize: 24, fontWeight: 700 }}>Journal</h1>
            <p style={{ color: t.isDark ? "#5A3AC4" : "#9A7AC4", margin: "6px 0 0", fontSize: 13 }}>{entries.length} {entries.length === 1 ? "entry" : "entries"} logged</p>
          </div>
          <button onClick={fetchEntries} style={{ background: "none", border: "none", cursor: "pointer", color: t.textMuted, padding: 4 }}><RefreshCw size={18} /></button>
        </div>
      </div>

      <div style={{ padding: "0 16px" }}>
        <button onClick={() => setView("editor")} style={{ width: "100%", marginTop: 16, padding: "14px", borderRadius: 16, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #9A8FC4, #7B6FAF)", color: "#fff", fontSize: 15, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 4px 16px rgba(154,143,196,0.4)" }}>
          <Plus size={18} /> New Journal Entry
        </button>

        <div style={{ display: "flex", gap: 8, marginTop: 14, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 4 }}>
          {(["All", ...ALL_MOODS] as (JournalMood | "All")[]).map(f => {
            const isSel = filterMood === f;
            const md = f !== "All" ? moodEmojis[f] : null;
            const chipBg = isSel ? (t.isDark ? (md?.darkBg ?? "#1E1830") : (md?.bg ?? "#EEE8FA")) : t.card;
            return (
              <button key={`filter-${f}`} onClick={() => setFilterMood(f)}
                style={{ flexShrink: 0, padding: "5px 14px", borderRadius: 20, border: "1.5px solid", borderColor: isSel ? (md?.color ?? "#9A8FC4") : t.border, background: chipBg, color: isSel ? (md?.color ?? "#9A8FC4") : t.textMuted, fontSize: 12, fontWeight: 500, cursor: "pointer", transition: "all 0.15s" }}>
                {f === "All" ? "All" : `${md?.emoji} ${f}`}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div style={{ marginTop: 40, textAlign: "center" }}><p style={{ color: t.textSubtle, fontSize: 13 }}>Loading entries…</p></div>
        ) : filteredEntries.length === 0 ? (
          <div style={{ marginTop: 40, textAlign: "center" }}>
            <p style={{ fontSize: 32, margin: "0 0 8px" }}>📔</p>
            <p style={{ color: t.textSubtle, fontSize: 14, fontWeight: 500 }}>No entries yet</p>
            <p style={{ color: t.textSubtle, fontSize: 12 }}>Tap "New Journal Entry" to start writing</p>
          </div>
        ) : (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            {filteredEntries.map(entry => {
              const mood = (entry.mood_tag as JournalMood) || "Calm";
              const md = moodEmojis[mood] || moodEmojis.Calm;
              const mbg = t.isDark ? md.darkBg : md.bg;
              return (
                <div key={`entry-${entry.id}`} style={{ position: "relative" }}>
                  <button onClick={() => { setSelectedEntry(entry); setView("detail"); }}
                    style={{ display: "block", textAlign: "left", width: "100%", background: t.card, borderRadius: 18, padding: "16px 48px 16px 16px", border: "none", cursor: "pointer", boxShadow: `0 2px 12px ${t.shadow}`, transition: "background 0.4s" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <Calendar size={12} color={t.textSubtle} />
                        <span style={{ color: t.textSubtle, fontSize: 11 }}>{formatDate(entry.created_at)}</span>
                      </div>
                      <span style={{ background: mbg, color: md.color, fontSize: 11, fontWeight: 500, padding: "3px 10px", borderRadius: 20 }}>{md.emoji} {mood}</span>
                    </div>
                    <h3 style={{ color: t.text, margin: "0 0 6px", fontSize: 15, fontWeight: 600 }}>{entry.title}</h3>
                    <p style={{ color: t.textMuted, margin: 0, fontSize: 13, lineHeight: 1.5 }}>{entry.content.slice(0, 100)}{entry.content.length > 100 ? "…" : ""}</p>
                  </button>
                  <button onClick={() => handleDelete(entry.id)} disabled={deletingId === entry.id}
                    style={{ position: "absolute", top: 12, right: 12, background: "none", border: "none", cursor: "pointer", color: t.textSubtle, padding: 4 }}>
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
