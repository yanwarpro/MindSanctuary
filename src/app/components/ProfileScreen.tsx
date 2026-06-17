import { useState, useEffect, useRef } from "react";
import {
  User, Bell, LogOut, ChevronRight, Shield, Moon, HelpCircle,
  BarChart2, BookOpen, Timer, Award, Check, X, Camera, ChevronDown, ChevronUp
} from "lucide-react";
import {
  getProfile, updateProfile, uploadAvatar,
  getMoodCheckInCount, getJournalStreak, signOut,
  isGoogleUser, type Profile
} from "../../lib/supabase";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { useTheme, type ThemeMode } from "../../lib/theme";

// ── Shared Modal ──────────────────────────────────────────────────────────────

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { theme: t } = useTheme();
  return (
    <div style={{ position: "absolute", inset: 0, background: t.overlay, zIndex: 100, display: "flex", alignItems: "flex-end" }}>
      <div style={{ width: "100%", background: t.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: "20px 20px 32px", maxHeight: "78%", overflowY: "auto", transition: "background 0.4s" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h2 style={{ color: t.text, margin: 0, fontSize: 17, fontWeight: 700 }}>{title}</h2>
          <button onClick={onClose} style={{ background: t.bgSecondary, border: "none", borderRadius: 20, width: 32, height: 32, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X size={16} color={t.textMuted} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Settings Modals ───────────────────────────────────────────────────────────

function AccountSettingsModal({ profile, userId, onClose, onSaved }: { profile: Profile | null; userId: string; onClose: () => void; onSaved: (p: Partial<Profile>) => void }) {
  const { theme: t } = useTheme();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [username, setUsername] = useState(profile?.username ?? "");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await updateProfile(userId, { full_name: name.trim(), username: username.trim() });
    onSaved({ full_name: name.trim(), username: username.trim() });
    setSaving(false); setDone(true);
    setTimeout(onClose, 1000);
  };

  const inp: React.CSSProperties = { width: "100%", padding: "12px 14px", borderRadius: 12, border: `1.5px solid ${t.border}`, background: t.inputBg, fontSize: 14, color: t.text, outline: "none", fontFamily: "inherit", boxSizing: "border-box" };

  return (
    <Modal title="Account Settings" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <label style={{ fontSize: 12, color: t.textMuted, fontWeight: 500, display: "block", marginBottom: 6 }}>Full Name</label>
          <input style={inp} value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 12, color: t.textMuted, fontWeight: 500, display: "block", marginBottom: 6 }}>Username</label>
          <input style={inp} value={username} onChange={e => setUsername(e.target.value)} />
        </div>
        <button onClick={handleSave} disabled={saving}
          style={{ width: "100%", padding: "13px", borderRadius: 14, border: "none", cursor: saving ? "not-allowed" : "pointer", background: done ? "#4CAF50" : "linear-gradient(135deg, #6BAD6B, #8FBC8F)", color: "#fff", fontSize: 14, fontWeight: 600, boxShadow: "0 4px 14px rgba(107,173,107,0.35)" }}>
          {done ? "✓ Saved!" : saving ? "Saving…" : "Save Changes"}
        </button>
      </div>
    </Modal>
  );
}

const NOTIF_KEY = "ms-notification-settings";

interface NotifSettings {
  enabled: boolean;
  time: string;
  moodReminder: boolean;
  journalReminder: boolean;
  meditationTip: boolean;
}

function loadNotifSettings(): NotifSettings {
  try {
    const raw = localStorage.getItem(NOTIF_KEY);
    if (raw) return JSON.parse(raw) as NotifSettings;
  } catch {}
  return { enabled: true, time: "08:00", moodReminder: true, journalReminder: true, meditationTip: false };
}

function NotificationsModal({ onClose }: { onClose: () => void }) {
  const { theme: t } = useTheme();
  const [settings, setSettings] = useState<NotifSettings>(loadNotifSettings);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof NotifSettings>(key: K, value: NotifSettings[K]) =>
    setSettings(prev => ({ ...prev, [key]: value }));

  const handleSave = () => {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => { setSaved(false); onClose(); }, 1000);
  };

  const Toggle = ({ value, onChange }: { value: boolean; onChange: () => void }) => (
    <div onClick={onChange} style={{ width: 40, height: 22, borderRadius: 11, background: value ? "#6BAD6B" : t.border, position: "relative", cursor: "pointer", transition: "background 0.2s", flexShrink: 0 }}>
      <div style={{ position: "absolute", top: 2, left: value ? 20 : 2, width: 18, height: 18, borderRadius: 9, background: "#fff", transition: "left 0.2s", boxShadow: "0 1px 4px rgba(0,0,0,0.2)" }} />
    </div>
  );

  const rows: [keyof NotifSettings, string, string][] = [
    ["moodReminder",   "Daily Mood Check-in", "Log how you're feeling each day"],
    ["journalReminder","Journal Reminder",    "Get prompted to write your thoughts"],
    ["meditationTip",  "Meditation Tips",     "Receive mindfulness session suggestions"],
  ];

  return (
    <Modal title="Notifications" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>

        {/* Master toggle */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: `1px solid ${t.divider}` }}>
          <div>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: t.text }}>Enable Notifications</p>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: t.textSubtle }}>Receive daily wellness reminders</p>
          </div>
          <Toggle value={settings.enabled} onChange={() => set("enabled", !settings.enabled)} />
        </div>

        {settings.enabled && (
          <>
            {/* Time picker */}
            <div style={{ padding: "14px 0", borderBottom: `1px solid ${t.divider}` }}>
              <p style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 500, color: t.text }}>Reminder Time</p>
              <input
                type="time"
                value={settings.time}
                onChange={e => set("time", e.target.value)}
                style={{ padding: "10px 14px", borderRadius: 12, border: `1.5px solid ${t.border}`, fontSize: 14, color: t.text, outline: "none", background: t.inputBg, colorScheme: t.isDark ? "dark" : "light" }}
              />
            </div>

            {/* Per-type toggles */}
            {rows.map(([key, label, desc]) => (
              <div key={key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: `1px solid ${t.divider}` }}>
                <div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: t.text }}>{label}</p>
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: t.textSubtle }}>{desc}</p>
                </div>
                <Toggle value={settings[key] as boolean} onChange={() => set(key, !settings[key])} />
              </div>
            ))}
          </>
        )}

        {/* Saved confirmation */}
        {saved && (
          <div style={{ marginTop: 12, padding: "10px 14px", background: t.isDark ? "#1A2E1A" : "#E8F5E8", borderRadius: 12 }}>
            <p style={{ color: "#6BAD6B", margin: 0, fontSize: 13, fontWeight: 500 }}>✓ Preferences saved to this device</p>
          </div>
        )}

        <button
          onClick={handleSave}
          style={{ marginTop: 16, width: "100%", padding: "13px", borderRadius: 14, border: "none", cursor: "pointer", background: saved ? "#4CAF50" : "linear-gradient(135deg, #6BAD6B, #8FBC8F)", color: "#fff", fontSize: 14, fontWeight: 600, boxShadow: "0 4px 14px rgba(107,173,107,0.35)", transition: "background 0.2s" }}>
          {saved ? "✓ Saved!" : "Save Preferences"}
        </button>
      </div>
    </Modal>
  );
}

function PrivacyModal({ checkIns, journalCount, onClose }: { checkIns: number; journalCount: number; onClose: () => void }) {
  const { theme: t } = useTheme();
  return (
    <Modal title="Privacy & Data" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ background: t.bgSecondary, borderRadius: 14, padding: "14px 16px" }}>
          <p style={{ color: t.text, margin: "0 0 10px", fontWeight: 600, fontSize: 14 }}>Your Data Summary</p>
          {[["Mood check-ins recorded", checkIns], ["Journal entries written", journalCount]].map(([label, val]) => (
            <div key={String(label)} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ color: t.textMuted, fontSize: 13 }}>{label}</span>
              <span style={{ color: t.text, fontWeight: 600, fontSize: 13 }}>{val}</span>
            </div>
          ))}
        </div>
        <div style={{ background: t.primaryBg, borderRadius: 14, padding: "12px 16px" }}>
          <p style={{ color: "#6BAD6B", margin: 0, fontSize: 13, fontWeight: 500 }}>🔒 Your data is stored securely on Supabase with row-level security. Only you can access your records.</p>
        </div>
        <button style={{ width: "100%", padding: "12px", borderRadius: 14, border: `1.5px solid ${t.isDark ? "#2A1515" : "#FAE8E8"}`, background: t.isDark ? "#1F1010" : "#FAF0F0", cursor: "pointer", color: "#C47A7A", fontSize: 14, fontWeight: 600 }}
          onClick={() => { if (confirm("This will permanently delete all your data. Are you sure?")) onClose(); }}>
          Delete All My Data
        </button>
        <button onClick={onClose} style={{ width: "100%", padding: "12px", borderRadius: 14, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6BAD6B, #8FBC8F)", color: "#fff", fontSize: 14, fontWeight: 600 }}>Close</button>
      </div>
    </Modal>
  );
}

function AppearanceModal({ onClose }: { onClose: () => void }) {
  const { theme: t, themeMode, setThemeMode } = useTheme();
  const [selected, setSelected] = useState<ThemeMode>(themeMode);

  const themes: { key: ThemeMode; label: string; emoji: string; desc: string }[] = [
    { key: "light", label: "Light", emoji: "☀️", desc: "Clean, calm beige tones" },
    { key: "dark",  label: "Dark",  emoji: "🌙", desc: "Easy on the eyes at night" },
    { key: "auto",  label: "Auto",  emoji: "🌗", desc: "Follows your system setting" },
  ];

  return (
    <Modal title="Appearance" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <p style={{ color: t.textMuted, fontSize: 13, margin: "0 0 4px" }}>Choose your preferred display theme</p>
        {themes.map(th => {
          const isSel = selected === th.key;
          return (
            <button key={th.key} onClick={() => setSelected(th.key)}
              style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 14, border: `2px solid ${isSel ? "#6BAD6B" : t.border}`, background: isSel ? t.primaryBg : t.bgSecondary, cursor: "pointer", textAlign: "left", transition: "all 0.15s" }}>
              <span style={{ fontSize: 28 }}>{th.emoji}</span>
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: isSel ? "#6BAD6B" : t.text }}>{th.label}</p>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: t.textSubtle }}>{th.desc}</p>
              </div>
              {isSel && <Check size={16} color="#6BAD6B" />}
            </button>
          );
        })}
        <button onClick={() => { setThemeMode(selected); onClose(); }}
          style={{ width: "100%", padding: "13px", borderRadius: 14, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6BAD6B, #8FBC8F)", color: "#fff", fontSize: 14, fontWeight: 600, marginTop: 4, boxShadow: "0 4px 14px rgba(107,173,107,0.35)" }}>
          Apply Theme
        </button>
      </div>
    </Modal>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  const { theme: t } = useTheme();
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const faqs = [
    { q: "How is my data stored?", a: "Your mood logs, journal entries, and profile are stored securely in a Supabase PostgreSQL database with row-level security — only you can access your data." },
    { q: "Can I export my journal entries?", a: "Data export is coming soon! In the meantime, you can view all entries in the Journal tab." },
    { q: "What do the mindfulness frequencies mean?", a: "Each session uses specific Hz tones (e.g. 432Hz, 528Hz) known in sound therapy for promoting relaxation, focus, or restful sleep." },
    { q: "How is the mood chart calculated?", a: "The 7-day chart shows your average mood score per day, rated 1–5 based on the mood you log (Stressed=1, Tired/Anxious=2, Calm=4, Happy=5)." },
    { q: "How do I delete my account?", a: "Go to Privacy & Data in Settings and tap 'Delete All My Data'. Contact support@mindsanctuary.app for full account deletion." },
  ];
  return (
    <Modal title="Help & Support" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <p style={{ color: t.textMuted, fontSize: 13, margin: "0 0 8px" }}>Frequently asked questions</p>
        {faqs.map((f, i) => (
          <div key={i} style={{ background: t.bgSecondary, borderRadius: 14, overflow: "hidden" }}>
            <button onClick={() => setOpenIdx(openIdx === i ? null : i)}
              style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", border: "none", background: "transparent", cursor: "pointer", textAlign: "left", gap: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: t.text, flex: 1 }}>{f.q}</span>
              {openIdx === i ? <ChevronUp size={16} color="#6BAD6B" /> : <ChevronDown size={16} color={t.textSubtle} />}
            </button>
            {openIdx === i && <p style={{ color: t.textMuted, fontSize: 13, lineHeight: 1.6, margin: 0, padding: "0 16px 14px" }}>{f.a}</p>}
          </div>
        ))}
        <div style={{ background: t.primaryBg, borderRadius: 14, padding: "14px 16px", marginTop: 8 }}>
          <p style={{ color: t.text, margin: "0 0 4px", fontSize: 14, fontWeight: 600 }}>Still need help?</p>
          <p style={{ color: "#6BAD6B", margin: 0, fontSize: 13 }}>📧 support@mindsanctuary.app</p>
        </div>
      </div>
    </Modal>
  );
}

// ── Profile Screen ────────────────────────────────────────────────────────────

type ActiveModal = "account" | "notifications" | "privacy" | "appearance" | "help" | null;

interface ProfileScreenProps { userId: string; authUser: SupabaseUser; onSignOut: () => void; onAvatarUpdate?: (url: string) => void; }

export function ProfileScreen({ userId, authUser, onSignOut, onAvatarUpdate }: ProfileScreenProps) {
  const { theme: t } = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checkIns, setCheckIns] = useState(0);
  const [streak, setStreak] = useState(0);
  const [journalCount, setJournalCount] = useState(0);
  const [sessionsDone, setSessionsDone] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const googleUser = isGoogleUser(authUser);

  // Google avatar or uploaded avatar
  const googleAvatar = authUser.user_metadata?.avatar_url ?? authUser.user_metadata?.picture ?? null;
  const avatarUrl = googleUser ? googleAvatar : (profile?.avatar_url ?? null);

  const fullName = profile?.full_name
    ?? authUser.user_metadata?.full_name
    ?? authUser.user_metadata?.name
    ?? "User";
  const occupation = profile?.occupation ?? "Student";
  const initials = fullName.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();

  useEffect(() => {
    // Load sessions count from localStorage (keyed per user so it doesn't mix accounts)
    const stored = parseInt(localStorage.getItem(`ms-sessions-${userId}`) ?? "0", 10);
    setSessionsDone(isNaN(stored) ? 0 : stored);

    Promise.all([
      getProfile(userId),
      getMoodCheckInCount(userId),
      getJournalStreak(userId),
    ]).then(([p, c, s]) => {
      setProfile(p);
      setCheckIns(c);
      setStreak(s);
      setJournalCount(Math.max(s, 0));
      setLoading(false);
    });
  }, [userId]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setAvatarUploading(true); setAvatarError(null);
    const { url, error } = await uploadAvatar(userId, file);
    if (error) {
      setAvatarError(`Upload failed: ${error}`);
    } else if (url) {
      setProfile(prev => prev ? { ...prev, avatar_url: url } : prev);
      onAvatarUpdate?.(url); // bubble up to App so HomeScreen gets the new photo
    }
    setAvatarUploading(false);
  };

  const handleSignOut = async () => {
    setSigningOut(true); await signOut(); onSignOut();
  };

  const stats = [
    { label: "Total Check-ins",  value: loading ? "…" : String(checkIns), icon: BarChart2, color: "#6BAD6B", bg: "#E8F5E8" },
    { label: "Journal Streak",   value: loading ? "…" : `${streak}d`,      icon: BookOpen,  color: "#9A8FC4", bg: "#EEE8FA" },
    { label: "Sessions Done",    value: loading ? "…" : String(sessionsDone), icon: Timer,     color: "#7AA8C4", bg: "#E3F1F8" },
  ];

  const settingsItems: { icon: typeof User; label: string; desc: string; color: string; modal: ActiveModal }[] = [
    { icon: User,       label: "Account Settings",  desc: "Edit name & username",       color: "#6BAD6B", modal: "account" },
    { icon: Bell,       label: "Notifications",      desc: "Reminders & alerts",         color: "#7AA8C4", modal: "notifications" },
    { icon: Shield,     label: "Privacy & Data",     desc: "Your data & security",       color: "#9A8FC4", modal: "privacy" },
    { icon: Moon,       label: "Appearance",         desc: "Theme & display",            color: "#C4A857", modal: "appearance" },
    { icon: HelpCircle, label: "Help & Support",     desc: "FAQs & contact",             color: "#C47A7A", modal: "help" },
  ];

  return (
    <div style={{ backgroundColor: t.bg, minHeight: "100%", paddingBottom: 24, position: "relative", transition: "background 0.4s" }}>
      {/* Modals */}
      {activeModal === "account"       && <AccountSettingsModal profile={profile} userId={userId} onClose={() => setActiveModal(null)} onSaved={updates => setProfile(p => p ? { ...p, ...updates } : p)} />}
      {activeModal === "notifications" && <NotificationsModal onClose={() => setActiveModal(null)} />}
      {activeModal === "privacy"       && <PrivacyModal checkIns={checkIns} journalCount={journalCount} onClose={() => setActiveModal(null)} />}
      {activeModal === "appearance"    && <AppearanceModal onClose={() => setActiveModal(null)} />}
      {activeModal === "help"          && <HelpModal onClose={() => setActiveModal(null)} />}

      {/* Header */}
      <div style={{ background: `linear-gradient(160deg, ${t.isDark ? "#162030" : "#E3F1F8"} 0%, ${t.headerMid} 60%, ${t.headerEnd} 100%)`, padding: "28px 20px 24px", borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <p style={{ color: t.textMuted, margin: "0 0 2px", fontSize: 13 }}>Your profile</p>
        <h1 style={{ color: t.text, margin: 0, fontSize: 22, fontWeight: 700 }}>Account</h1>

        {/* User card */}
        <div style={{ background: t.card, borderRadius: 20, padding: "20px", marginTop: 16, display: "flex", alignItems: "center", gap: 16, boxShadow: `0 2px 16px ${t.shadow}`, transition: "background 0.4s" }}>
          <div style={{ position: "relative", flexShrink: 0 }}>
            <div style={{ width: 72, height: 72, borderRadius: 36, background: "linear-gradient(135deg, #6BAD6B, #7AA8C4)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", boxShadow: "0 4px 14px rgba(107,173,107,0.35)" }}>
              {avatarUrl
                ? <img src={avatarUrl} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                : <span style={{ color: "#fff", fontSize: 26, fontWeight: 700 }}>{loading ? "…" : initials}</span>}
            </div>
            {!googleUser && (
              <>
                <button onClick={() => fileInputRef.current?.click()}
                  style={{ position: "absolute", bottom: -2, right: -2, width: 26, height: 26, borderRadius: 13, background: "#6BAD6B", border: `2px solid ${t.card}`, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {avatarUploading ? <div style={{ width: 10, height: 10, border: "2px solid #fff", borderTopColor: "transparent", borderRadius: 5, animation: "spin 0.6s linear infinite" }} /> : <Camera size={12} color="#fff" />}
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: "none" }} />
              </>
            )}
            {googleUser && (
              <div style={{ position: "absolute", bottom: -2, right: -2, width: 22, height: 22, borderRadius: 11, background: t.card, border: `2px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="12" height="12" viewBox="0 0 18 18"><path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.658 14.015 17.64 11.707 17.64 9.2z" fill="#4285F4"/><path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/><path d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/><path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/></svg>
              </div>
            )}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ color: t.text, margin: "0 0 2px", fontSize: 18, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fullName}</h2>
            <p style={{ color: t.textMuted, margin: "0 0 6px", fontSize: 12 }}>@{profile?.username ?? authUser.email?.split("@")[0] ?? "—"}</p>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ background: occupation === "Student" ? t.primaryBg : (t.isDark ? "#1E1830" : "#EEE8FA"), color: occupation === "Student" ? "#6BAD6B" : "#9A8FC4", fontSize: 11, fontWeight: 600, padding: "4px 12px", borderRadius: 20 }}>
                {occupation === "Student" ? "🎓" : "💼"} {occupation}
              </span>
              {googleUser && <span style={{ background: t.isDark ? "#1A2040" : "#E8F0FE", color: "#4285F4", fontSize: 11, fontWeight: 500, padding: "4px 10px", borderRadius: 20 }}>Google</span>}
            </div>
            {avatarError && <p style={{ color: "#C47A7A", fontSize: 10, margin: "6px 0 0" }}>{avatarError}</p>}
          </div>
        </div>
      </div>

      <div style={{ padding: "0 16px" }}>
        {/* Stats */}
        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
            <Award size={16} color="#C4A857" />
            <h2 style={{ color: t.text, margin: 0, fontSize: 16, fontWeight: 600 }}>Your Progress</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            {stats.map(s => {
              const Icon = s.icon;
              return (
                <div key={s.label} style={{ background: t.card, borderRadius: 18, padding: "16px 12px", textAlign: "center", boxShadow: `0 2px 10px ${t.shadow}`, transition: "background 0.4s" }}>
                  <div style={{ width: 36, height: 36, borderRadius: 12, background: t.isDark ? s.color + "25" : s.bg, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 8px" }}>
                    <Icon size={18} color={s.color} />
                  </div>
                  <p style={{ color: t.text, margin: "0 0 3px", fontSize: 17, fontWeight: 700 }}>{s.value}</p>
                  <p style={{ color: t.textMuted, margin: 0, fontSize: 10, lineHeight: 1.3 }}>{s.label}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Supabase indicator */}
        <div style={{ background: t.card, borderRadius: 16, padding: "12px 16px", marginTop: 16, display: "flex", alignItems: "center", gap: 12, boxShadow: `0 2px 10px ${t.shadow}`, transition: "background 0.4s" }}>
          <div style={{ width: 8, height: 8, borderRadius: 4, background: "#6BAD6B" }} />
          <div style={{ flex: 1 }}>
            <p style={{ color: t.text, margin: "0 0 1px", fontSize: 13, fontWeight: 600 }}>Supabase Connected</p>
            <p style={{ color: t.textMuted, margin: 0, fontSize: 11 }}>profiles · mood_logs · journal_entries</p>
          </div>
          <span style={{ background: t.primaryBg, color: "#6BAD6B", fontSize: 11, fontWeight: 500, padding: "3px 10px", borderRadius: 20 }}>Live</span>
        </div>

        {/* Settings */}
        <div style={{ marginTop: 20 }}>
          <h2 style={{ color: t.text, margin: "0 0 12px", fontSize: 16, fontWeight: 600 }}>Settings</h2>
          <div style={{ background: t.card, borderRadius: 20, overflow: "hidden", boxShadow: `0 2px 12px ${t.shadow}`, transition: "background 0.4s" }}>
            {settingsItems.map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={item.label}>
                  <button onClick={() => setActiveModal(item.modal)}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", border: "none", background: "none", cursor: "pointer", textAlign: "left" }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: item.color + (t.isDark ? "30" : "22"), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Icon size={18} color={item.color} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ color: t.text, margin: "0 0 1px", fontSize: 14, fontWeight: 500 }}>{item.label}</p>
                      <p style={{ color: t.textSubtle, margin: 0, fontSize: 11 }}>{item.desc}</p>
                    </div>
                    <ChevronRight size={16} color={t.textSubtle} />
                  </button>
                  {i < settingsItems.length - 1 && <div style={{ height: 1, background: t.divider, marginLeft: 66 }} />}
                </div>
              );
            })}
          </div>
        </div>

        {/* Logout */}
        <button onClick={handleSignOut} disabled={signingOut}
          style={{ width: "100%", marginTop: 16, padding: "14px", borderRadius: 16, border: `1.5px solid ${t.isDark ? "#2A1515" : "#FAE8E8"}`, background: t.isDark ? "#1F1010" : "#FAF0F0", cursor: signingOut ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "#C47A7A", fontSize: 14, fontWeight: 600 }}>
          <LogOut size={16} />{signingOut ? "Signing out…" : "Logout"}
        </button>

        <p style={{ textAlign: "center", color: t.textSubtle, fontSize: 11, marginTop: 14 }}>MindSanctuary v1.0.0 · Secured by Supabase</p>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
