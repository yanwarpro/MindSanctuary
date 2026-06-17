import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

export type ThemeMode = "light" | "dark" | "auto";

export interface ThemeTokens {
  mode: ThemeMode;
  isDark: boolean;
  bg: string;
  bgSecondary: string;
  card: string;
  cardAlt: string;
  navBg: string;
  inputBg: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  border: string;
  divider: string;
  primary: string;
  primaryBg: string;
  primaryMuted: string;
  headerStart: string;
  headerMid: string;
  headerEnd: string;
  overlay: string;
  shadow: string;
}

const light: ThemeTokens = {
  mode: "light", isDark: false,
  bg: "#FAF8F5", bgSecondary: "#F5F0EB", card: "#FFFFFF", cardAlt: "#FAF8F5", navBg: "#FFFFFF", inputBg: "#FAFAFA",
  text: "#3D3D3D", textMuted: "#7A7A7A", textSubtle: "#A0A0A0",
  border: "#F0EDE8", divider: "#F5F5F5",
  primary: "#6BAD6B", primaryBg: "#E8F5E8", primaryMuted: "#C8E6C8",
  headerStart: "#E8F4E8", headerMid: "#F5F0EB", headerEnd: "#FAF8F5",
  overlay: "rgba(0,0,0,0.45)",
  shadow: "rgba(0,0,0,0.06)",
};

const dark: ThemeTokens = {
  mode: "dark", isDark: true,
  bg: "#141714", bgSecondary: "#1C201C", card: "#1F231F", cardAlt: "#1A1D1A", navBg: "#161A16", inputBg: "#242824",
  text: "#DFF0DF", textMuted: "#7A987A", textSubtle: "#4A604A",
  border: "#2A322A", divider: "#232823",
  primary: "#6BAD6B", primaryBg: "#1A2E1A", primaryMuted: "#1F3A1F",
  headerStart: "#182018", headerMid: "#1E1C22", headerEnd: "#141714",
  overlay: "rgba(0,0,0,0.65)",
  shadow: "rgba(0,0,0,0.25)",
};

function resolveTheme(mode: ThemeMode): ThemeTokens {
  if (mode === "auto") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    return prefersDark ? { ...dark, mode: "auto" } : { ...light, mode: "auto" };
  }
  return mode === "dark" ? dark : light;
}

interface ThemeCtx {
  theme: ThemeTokens;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeCtx>({
  theme: light, themeMode: "light", setThemeMode: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    return (localStorage.getItem("ms-theme") as ThemeMode) ?? "light";
  });
  const [theme, setTheme] = useState<ThemeTokens>(() =>
    resolveTheme((localStorage.getItem("ms-theme") as ThemeMode) ?? "light")
  );

  const setThemeMode = (m: ThemeMode) => {
    setThemeModeState(m);
    localStorage.setItem("ms-theme", m);
    setTheme(resolveTheme(m));
  };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => { if (themeMode === "auto") setTheme(resolveTheme("auto")); };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [themeMode]);

  return (
    <ThemeContext.Provider value={{ theme, themeMode, setThemeMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
