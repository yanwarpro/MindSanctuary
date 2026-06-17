import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTheme } from "../../lib/theme";

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const { theme: t } = useTheme();
  const [phase, setPhase] = useState<"logo" | "text" | "tagline" | "exit">("logo");

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("text"),    500);
    const t2 = setTimeout(() => setPhase("tagline"), 1100);
    const t3 = setTimeout(() => setPhase("exit"),    2400);
    const t4 = setTimeout(() => onDone(),            3000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
  }, [onDone]);

  // Dynamic gradient based on theme
  const bgGrad = t.isDark
    ? "linear-gradient(160deg, #182018 0%, #1A1820 55%, #181E28 100%)"
    : "linear-gradient(160deg, #E8F4E8 0%, #F0EBE3 55%, #EAE4F4 100%)";

  const blob1Color = t.isDark ? "#6BAD6B30" : "#8FBC8F55";
  const blob2Color = t.isDark ? "#9A8FC430" : "#9A8FC455";
  const blob3Color = t.isDark ? "#7AA8C430" : "#7AA8C455";
  const subtitleColor = t.isDark ? "#5A7A5A" : "#7A7A7A";
  const footerColor  = t.isDark ? "#2A4A2A" : "#C0C0C0";

  return (
    <AnimatePresence>
      {phase !== "exit" ? (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: "easeInOut" }}
          style={{
            position: "absolute", inset: 0, zIndex: 50,
            background: bgGrad,
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            transition: "background 0.4s",
          }}
        >
          {/* Ambient blobs */}
          <motion.div
            animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.55, 0.35] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            style={{ position: "absolute", top: "12%", left: "10%", width: 160, height: 160, borderRadius: "50%", background: `radial-gradient(circle, ${blob1Color}, transparent 70%)` }}
          />
          <motion.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.25, 0.45, 0.25] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
            style={{ position: "absolute", bottom: "18%", right: "8%", width: 140, height: 140, borderRadius: "50%", background: `radial-gradient(circle, ${blob2Color}, transparent 70%)` }}
          />
          <motion.div
            animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.35, 0.2] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
            style={{ position: "absolute", top: "45%", right: "15%", width: 100, height: 100, borderRadius: "50%", background: `radial-gradient(circle, ${blob3Color}, transparent 70%)` }}
          />

          {/* Logo */}
          <motion.div
            initial={{ scale: 0, rotate: -20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
            style={{ width: 88, height: 88, borderRadius: 26, background: "linear-gradient(145deg, #6BAD6B, #8FBC8F)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 16px 48px rgba(107,173,107,0.38), 0 4px 16px rgba(107,173,107,0.22)", marginBottom: 24, position: "relative" }}
          >
            <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
              <path d="M23 6C14 6 7 14 7 22C7 32 16 40 23 40C30 40 39 32 39 22C39 14 32 6 23 6Z" fill="white" opacity="0.92" />
              <path d="M23 40C23 40 23 25 23 18" stroke="#6BAD6B" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M23 28C20 24 14 22 14 22C14 22 18 30 23 32" stroke="#6BAD6B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M23 24C26 20 32 18 32 18C32 18 29 27 23 28" stroke="#6BAD6B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <motion.div
              animate={{ scale: [1, 1.55], opacity: [0.5, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut", delay: 0.4 }}
              style={{ position: "absolute", inset: -4, borderRadius: 30, border: "2px solid #6BAD6B" }}
            />
          </motion.div>

          {/* App name */}
          <AnimatePresence>
            {(phase === "text" || phase === "tagline") && (
              <motion.h1
                key="appname"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                style={{ color: t.text, fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: -0.5 }}
              >
                MindSanctuary
              </motion.h1>
            )}
          </AnimatePresence>

          {/* Tagline */}
          <AnimatePresence>
            {phase === "tagline" && (
              <motion.p
                key="tagline"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                style={{ color: subtitleColor, fontSize: 13, margin: "8px 0 0", letterSpacing: 0.2 }}
              >
                Your personal mental sanctuary
              </motion.p>
            )}
          </AnimatePresence>

          {/* Loading dots */}
          <AnimatePresence>
            {phase === "tagline" && (
              <motion.div
                key="dots"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                style={{ display: "flex", gap: 6, marginTop: 40 }}
              >
                {[0, 1, 2].map(i => (
                  <motion.div
                    key={i}
                    animate={{ y: [0, -6, 0], opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
                    style={{ width: 7, height: 7, borderRadius: 4, background: "#6BAD6B" }}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            transition={{ delay: 1.5 }}
            style={{ position: "absolute", bottom: 28, color: footerColor, fontSize: 11, letterSpacing: 0.5 }}
          >
            Powered by Supabase
          </motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
