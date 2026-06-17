import { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HomeScreen } from "./components/HomeScreen";
import { EmotionScreen } from "./components/EmotionScreen";
import { JournalScreen } from "./components/JournalScreen";
import { ProfileScreen } from "./components/ProfileScreen";
import { AuthScreen, OccupationGate } from "./components/AuthScreen";
import { SplashScreen } from "./components/SplashScreen";
import { supabase, getProfile } from "../lib/supabase";
import { ThemeProvider, useTheme } from "../lib/theme";
import type { User } from "@supabase/supabase-js";

type Tab = "home" | "emotion" | "journal" | "profile";
const TAB_ORDER: Tab[] = ["home", "emotion", "journal", "profile"];
const tabLabels: Record<Tab, string> = { home: "Home", emotion: "Emotion", journal: "Journal", profile: "Profile" };

function NavIcon({ tab, active, isDark }: { tab: Tab; active: boolean; isDark: boolean }) {
  const color = active ? "#6BAD6B" : "#5A6A5A";
  const sw = active ? 2.2 : 1.8;

  if (tab === "home") return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M3 12L12 3L21 12V21H15V15H9V21H3V12Z" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" fill={active ? (isDark ? "#1A2E1A" : "#E8F5E8") : "none"} />
    </svg>
  );
  if (tab === "emotion") return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      {/* Line chart icon */}
      <polyline points="3,17 8,11 13,14 21,5" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="8"  cy="11" r={active ? 2 : 1.5} fill={color} />
      <circle cx="13" cy="14" r={active ? 2 : 1.5} fill={color} />
      <circle cx="21" cy="5"  r={active ? 2 : 1.5} fill={color} />
      <circle cx="3"  cy="17" r={active ? 2 : 1.5} fill={active ? "#6BAD6B" : color} />
      <line x1="3" y1="20" x2="21" y2="20" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
    </svg>
  );
  if (tab === "journal") return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="3" width="14" height="18" rx="2" stroke={color} strokeWidth={sw} fill={active ? (isDark ? "#1E1830" : "#EEE8FA") : "none"} />
      <line x1="8" y1="8"  x2="14" y2="8"  stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="8" y1="12" x2="14" y2="12" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="8" y1="16" x2="11" y2="16" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="18" cy="18" r="4" fill={active ? "#9A8FC4" : (isDark ? "#2A2A3A" : "#D0D0D0")} />
      <line x1="18" y1="16" x2="18" y2="20" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="16" y1="18" x2="20" y2="18" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8" r="4" stroke={color} strokeWidth={sw} fill={active ? (isDark ? "#162030" : "#E3F1F8") : "none"} />
      <path d="M5 20C5 17 8 15 12 15C16 15 19 17 19 20" stroke={color} strokeWidth={sw} strokeLinecap="round" />
    </svg>
  );
}

function AppInner() {
  const { theme: t } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [needsOccupation, setNeedsOccupation] = useState(false);
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const prevTabRef = useRef<Tab>("home");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) await checkOccupation(u);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) await checkOccupation(u);
    });
    return () => subscription.unsubscribe();
  }, []);

  const checkOccupation = async (u: User) => {
    const profile = await getProfile(u.id);
    // Always sync the DB avatar so email users with uploaded photos get it shown
    if (profile?.avatar_url) setProfileAvatarUrl(profile.avatar_url);
    if (u.app_metadata?.provider === "google") {
      setNeedsOccupation(!profile?.occupation);
    } else {
      setNeedsOccupation(false);
    }
  };

  const handleTabChange = (tab: Tab) => {
    prevTabRef.current = activeTab;
    setActiveTab(tab);
  };

  const direction = TAB_ORDER.indexOf(activeTab) >= TAB_ORDER.indexOf(prevTabRef.current) ? 1 : -1;
  const variants = {
    enter:  { x: `${direction * 100}%`,  opacity: 0 },
    center: { x: "0%",                   opacity: 1 },
    exit:   { x: `${-direction * 100}%`, opacity: 0 },
  };

  const userName  = user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? user?.email?.split("@")[0] ?? "there";
  // DB avatar_url wins (uploaded photo); fall back to Google OAuth picture for Google users
  const avatarUrl = profileAvatarUrl ?? user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture ?? null;

  return (
    <div style={{
      width: "100%", minHeight: "100vh",
      background: t.isDark
        ? "linear-gradient(145deg, #0A100A 0%, #101218 50%, #0A100F 100%)"
        : "linear-gradient(145deg, #D4E8D4 0%, #E8E0D0 50%, #D0DDE8 100%)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "20px 0",
      fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
      transition: "background 0.5s ease",
    }}>
      <div style={{
        width: 390, height: 844, background: t.bg, borderRadius: 44,
        overflow: "hidden", position: "relative", display: "flex", flexDirection: "column",
        boxShadow: `0 40px 80px rgba(0,0,0,${t.isDark ? 0.7 : 0.25}), 0 0 0 12px #2A2A2A, 0 0 0 14px #1A1A1A`,
        transition: "background 0.5s ease",
      }}>
        {/* Status bar */}
        <div style={{ height: 44, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 28px", flexShrink: 0, position: "relative", zIndex: 10 }}>
          <div style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", width: 120, height: 34, background: "#1A1A1A", borderBottomLeftRadius: 20, borderBottomRightRadius: 20 }} />
          <span style={{ color: t.text, fontSize: 12, fontWeight: 700, zIndex: 1 }}>
            {new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
          </span>
          <div style={{ display: "flex", gap: 5, alignItems: "center", zIndex: 1 }}>
            <div style={{ display: "flex", gap: 2, alignItems: "flex-end" }}>
              {[8, 10, 12].map((h, i) => <div key={`bar-${i}`} style={{ width: 3, height: h, background: t.text, borderRadius: 1 }} />)}
            </div>
            <svg width="14" height="10" viewBox="0 0 14 10" fill="none">
              <path d="M7 7.5C7.6 6.9 8.4 6.9 9 7.5" stroke={t.text} strokeWidth="1.5" strokeLinecap="round" />
              <path d="M5 5.5C6.1 4.4 7.9 4.4 9 5.5" stroke={t.text} strokeWidth="1.5" strokeLinecap="round" />
              <path d="M3 3.2C5 1.2 9 1.2 11 3.2" stroke={t.text} strokeWidth="1.5" strokeLinecap="round" />
              <circle cx="7" cy="9" r="1" fill={t.text} />
            </svg>
            <div style={{ position: "relative", width: 20, height: 10 }}>
              <div style={{ width: 18, height: 10, borderRadius: 3, border: `1.5px solid ${t.text}` }} />
              <div style={{ position: "absolute", right: -3, top: "50%", transform: "translateY(-50%)", width: 2, height: 5, background: t.text, borderRadius: 1 }} />
              <div style={{ position: "absolute", left: 2, top: 2, width: 11, height: 6, background: "#6BAD6B", borderRadius: 1.5 }} />
            </div>
          </div>
        </div>

        {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}

        {!showSplash && !authLoading && !user && (
          <div style={{ flex: 1, overflowY: "auto", scrollbarWidth: "none" }}>
            <AuthScreen onAuth={() => {}} />
          </div>
        )}

        {!showSplash && !authLoading && user && needsOccupation && (
          <div style={{ flex: 1, overflowY: "auto", scrollbarWidth: "none" }}>
            <OccupationGate user={user} onDone={() => setNeedsOccupation(false)} />
          </div>
        )}

        {!showSplash && !authLoading && user && !needsOccupation && (
          <>
            <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={activeTab} variants={variants} initial="enter" animate="center" exit="exit"
                  transition={{ type: "spring", stiffness: 340, damping: 32, mass: 0.9 }}
                  style={{ position: "absolute", inset: 0, overflowY: "auto", overflowX: "hidden", scrollbarWidth: "none" }}
                >
                  {activeTab === "home"    && <HomeScreen userId={user.id} userName={userName} avatarUrl={avatarUrl} onNavigateToEmotion={() => handleTabChange("emotion")} />}
                  {activeTab === "emotion" && <EmotionScreen userId={user.id} />}
                  {activeTab === "journal" && <JournalScreen userId={user.id} />}
                  {activeTab === "profile" && <ProfileScreen userId={user.id} authUser={user} onSignOut={() => { setUser(null); setActiveTab("home"); }} onAvatarUpdate={url => setProfileAvatarUrl(url)} />}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom nav */}
            <div style={{ flexShrink: 0, background: t.navBg, borderTop: `1px solid ${t.border}`, display: "flex", alignItems: "center", paddingBottom: 20, boxShadow: `0 -4px 20px ${t.shadow}`, position: "relative", zIndex: 20, transition: "background 0.5s ease" }}>
              {TAB_ORDER.map(tab => (
                <button key={`nav-${tab}`} onClick={() => handleTabChange(tab)}
                  style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 0", border: "none", background: "none", cursor: "pointer" }}>
                  <motion.div
                    initial={{ background: "rgba(0,0,0,0)", scale: 1 }}
                    animate={{ background: activeTab === tab ? t.primaryBg : "rgba(0,0,0,0)", scale: activeTab === tab ? 1.06 : 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 28 }}
                    style={{ padding: "6px 16px", borderRadius: 20 }}
                  >
                    <NavIcon tab={tab} active={activeTab === tab} isDark={t.isDark} />
                  </motion.div>
                  <motion.span
                    animate={{ color: activeTab === tab ? "#6BAD6B" : t.textSubtle }}
                    style={{ fontSize: 11, fontWeight: activeTab === tab ? 600 : 400 }}
                  >
                    {tabLabels[tab]}
                  </motion.span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div style={{ position: "fixed", bottom: 16, left: 0, right: 0, textAlign: "center", pointerEvents: "none" }}>
        <span style={{ background: "rgba(255,255,255,0.85)", backdropFilter: "blur(8px)", color: "#7A7A7A", fontSize: 12, padding: "6px 16px", borderRadius: 20, boxShadow: "0 2px 10px rgba(0,0,0,0.1)" }}>
          MindSanctuary — Powered by Supabase
        </span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}
