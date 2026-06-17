import { useState } from "react";
import { Eye, EyeOff, Leaf } from "lucide-react";
import { signIn, signUp, signInWithGoogle, updateProfile } from "../../lib/supabase";
import type { User } from "@supabase/supabase-js";

// ── Occupation picker shown after Google OAuth on first login ─────────────────
interface OccupationGateProps {
  user: User;
  onDone: () => void;
}

export function OccupationGate({ user, onDone }: OccupationGateProps) {
  const [occupation, setOccupation] = useState<"Student" | "Professional">("Student");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const fullName = user.user_metadata?.full_name ?? user.user_metadata?.name ?? "";
    const email = user.email ?? "";
    await updateProfile(user.id, {
      full_name: fullName,
      username: email.split("@")[0],
      occupation,
      avatar_url: user.user_metadata?.avatar_url ?? null,
    });
    setSaving(false);
    onDone();
  };

  const name = user.user_metadata?.full_name ?? user.user_metadata?.name ?? "there";

  return (
    <div style={{ minHeight: "100%", background: "linear-gradient(160deg, #E8F4E8 0%, #F5F0EB 50%, #EEE8FA 100%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 24px" }}>
      <div style={{ width: 64, height: 64, borderRadius: 20, background: "linear-gradient(135deg, #6BAD6B, #8FBC8F)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 24px rgba(107,173,107,0.35)", marginBottom: 12 }}>
        <Leaf size={32} color="#fff" />
      </div>
      <h1 style={{ color: "#3D3D3D", margin: "0 0 6px", fontSize: 22, fontWeight: 700 }}>Welcome, {name.split(" ")[0]}!</h1>
      <p style={{ color: "#7A7A7A", margin: "0 0 32px", fontSize: 13, textAlign: "center" }}>One quick thing — tell us about yourself</p>

      <div style={{ width: "100%", background: "#fff", borderRadius: 24, padding: "24px 20px", boxShadow: "0 4px 32px rgba(0,0,0,0.08)" }}>
        <p style={{ color: "#3D3D3D", fontWeight: 600, fontSize: 15, margin: "0 0 16px", textAlign: "center" }}>I am a…</p>
        <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
          {(["Student", "Professional"] as const).map(occ => (
            <button key={occ} onClick={() => setOccupation(occ)}
              style={{ flex: 1, padding: "16px 0", borderRadius: 16, border: "2px solid", borderColor: occupation === occ ? "#6BAD6B" : "#E8E8E8", background: occupation === occ ? "#E8F5E8" : "#FAFAFA", cursor: "pointer", transition: "all 0.18s" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>{occ === "Student" ? "🎓" : "💼"}</div>
              <p style={{ color: occupation === occ ? "#6BAD6B" : "#7A7A7A", margin: 0, fontSize: 14, fontWeight: 600 }}>{occ}</p>
              <p style={{ color: "#A0A0A0", margin: "4px 0 0", fontSize: 11 }}>{occ === "Student" ? "Academic / campus life" : "Career / work life"}</p>
            </button>
          ))}
        </div>
        <button onClick={handleSave} disabled={saving}
          style={{ width: "100%", padding: "14px", borderRadius: 16, border: "none", cursor: saving ? "not-allowed" : "pointer", background: "linear-gradient(135deg, #6BAD6B, #8FBC8F)", color: "#fff", fontSize: 15, fontWeight: 600, boxShadow: "0 4px 16px rgba(107,173,107,0.4)" }}>
          {saving ? "Saving…" : "Continue →"}
        </button>
      </div>
    </div>
  );
}

// ── Main Auth Screen ──────────────────────────────────────────────────────────

type Mode = "signin" | "signup";

interface AuthScreenProps { onAuth: () => void; }

export function AuthScreen({ onAuth }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [occupation, setOccupation] = useState<"Student" | "Professional">("Student");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) { setError("Please fill in all required fields."); return; }
    if (mode === "signup" && !fullName.trim()) { setError("Please enter your name."); return; }
    setLoading(true); setError(null); setSuccessMsg(null);

    if (mode === "signin") {
      const { error: err } = await signIn(email.trim(), password);
      if (err) { setError(err); setLoading(false); return; }
      onAuth();
    } else {
      const { error: err } = await signUp(email.trim(), password, fullName.trim(), occupation);
      if (err) { setError(err); setLoading(false); return; }
      setSuccessMsg("Account created! Check your email to confirm, then sign in.");
      setMode("signin"); setPassword("");
    }
    setLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true); setError(null);
    const { error: err } = await signInWithGoogle();
    if (err) { setError(err); setGoogleLoading(false); }
    // Page will redirect; no need to setLoading(false)
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "13px 16px", borderRadius: 14,
    border: "1.5px solid #E8E8E8", background: "#FAFAFA",
    fontSize: 15, color: "#3D3D3D", outline: "none",
    fontFamily: "inherit", boxSizing: "border-box", transition: "border-color 0.15s",
  };

  return (
    <div style={{ minHeight: "100%", background: "linear-gradient(160deg, #E8F4E8 0%, #F5F0EB 50%, #EEE8FA 100%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 24px" }}>
      {/* Logo */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 28 }}>
        <div style={{ width: 64, height: 64, borderRadius: 20, background: "linear-gradient(135deg, #6BAD6B, #8FBC8F)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 24px rgba(107,173,107,0.35)", marginBottom: 12 }}>
          <Leaf size={32} color="#fff" />
        </div>
        <h1 style={{ color: "#3D3D3D", margin: 0, fontSize: 24, fontWeight: 700 }}>MindSanctuary</h1>
        <p style={{ color: "#7A7A7A", margin: "6px 0 0", fontSize: 13, textAlign: "center" }}>Your personal mental wellness companion</p>
      </div>

      <div style={{ width: "100%", background: "#fff", borderRadius: 24, padding: "24px 20px", boxShadow: "0 4px 32px rgba(0,0,0,0.08)" }}>
        {/* Mode tabs */}
        <div style={{ display: "flex", background: "#F5F0EB", borderRadius: 12, padding: 4, marginBottom: 20 }}>
          {(["signin", "signup"] as Mode[]).map(m => (
            <button key={m} onClick={() => { setMode(m); setError(null); setSuccessMsg(null); }}
              style={{ flex: 1, padding: "9px 0", borderRadius: 10, border: "none", cursor: "pointer", background: mode === m ? "#fff" : "transparent", color: mode === m ? "#3D3D3D" : "#7A7A7A", fontSize: 13, fontWeight: mode === m ? 600 : 400, boxShadow: mode === m ? "0 2px 8px rgba(0,0,0,0.08)" : "none", transition: "all 0.18s" }}>
              {m === "signin" ? "Sign In" : "Sign Up"}
            </button>
          ))}
        </div>

        {/* Google button */}
        <button onClick={handleGoogleSignIn} disabled={googleLoading}
          style={{ width: "100%", padding: "13px", borderRadius: 14, border: "1.5px solid #E8E8E8", background: "#fff", cursor: googleLoading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 16, transition: "all 0.15s" }}>
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
            <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/>
            <path d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
            <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
          </svg>
          <span style={{ fontSize: 14, fontWeight: 500, color: "#3D3D3D" }}>
            {googleLoading ? "Redirecting…" : `${mode === "signin" ? "Sign in" : "Sign up"} with Google`}
          </span>
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 1, background: "#F0EDE8" }} />
          <span style={{ color: "#B0B0B0", fontSize: 12 }}>or with email</span>
          <div style={{ flex: 1, height: 1, background: "#F0EDE8" }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {mode === "signup" && (
            <div>
              <label style={{ fontSize: 12, color: "#7A7A7A", fontWeight: 500, display: "block", marginBottom: 6 }}>Full Name</label>
              <input style={inputStyle} placeholder="Alex Morgan" value={fullName} onChange={e => setFullName(e.target.value)} />
            </div>
          )}

          <div>
            <label style={{ fontSize: 12, color: "#7A7A7A", fontWeight: 500, display: "block", marginBottom: 6 }}>Email</label>
            <input style={inputStyle} type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSubmit()} />
          </div>

          <div>
            <label style={{ fontSize: 12, color: "#7A7A7A", fontWeight: 500, display: "block", marginBottom: 6 }}>Password</label>
            <div style={{ position: "relative" }}>
              <input style={{ ...inputStyle, paddingRight: 44 }} type={showPassword ? "text" : "password"} placeholder="Min. 6 characters" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSubmit()} />
              <button onClick={() => setShowPassword(p => !p)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#A0A0A0" }}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {mode === "signup" && (
            <div>
              <label style={{ fontSize: 12, color: "#7A7A7A", fontWeight: 500, display: "block", marginBottom: 8 }}>I am a…</label>
              <div style={{ display: "flex", gap: 8 }}>
                {(["Student", "Professional"] as const).map(occ => (
                  <button key={occ} onClick={() => setOccupation(occ)}
                    style={{ flex: 1, padding: "10px 0", borderRadius: 12, border: "1.5px solid", borderColor: occupation === occ ? "#6BAD6B" : "#E8E8E8", background: occupation === occ ? "#E8F5E8" : "#fff", color: occupation === occ ? "#6BAD6B" : "#7A7A7A", fontSize: 13, fontWeight: 500, cursor: "pointer", transition: "all 0.15s" }}>
                    {occ === "Student" ? "🎓 Student" : "💼 Professional"}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && <div style={{ marginTop: 12, padding: "10px 14px", background: "#FAE8E8", borderRadius: 10 }}><p style={{ color: "#C47A7A", fontSize: 12, margin: 0 }}>{error}</p></div>}
        {successMsg && <div style={{ marginTop: 12, padding: "10px 14px", background: "#E8F5E8", borderRadius: 10 }}><p style={{ color: "#6BAD6B", fontSize: 12, margin: 0 }}>{successMsg}</p></div>}

        <button onClick={handleSubmit} disabled={loading}
          style={{ width: "100%", marginTop: 20, padding: "14px", borderRadius: 16, border: "none", cursor: loading ? "not-allowed" : "pointer", background: loading ? "#C8E6C8" : "linear-gradient(135deg, #6BAD6B, #8FBC8F)", color: "#fff", fontSize: 15, fontWeight: 600, boxShadow: loading ? "none" : "0 4px 16px rgba(107,173,107,0.4)", transition: "all 0.2s" }}>
          {loading ? "Please wait…" : mode === "signin" ? "Sign In" : "Create Account"}
        </button>

        <p style={{ color: "#7A7A7A", fontSize: 12, textAlign: "center", marginTop: 16 }}>
          {mode === "signin" ? "No account? " : "Have an account? "}
          <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(null); }} style={{ background: "none", border: "none", color: "#6BAD6B", fontWeight: 600, cursor: "pointer", fontSize: 12 }}>
            {mode === "signin" ? "Sign Up" : "Sign In"}
          </button>
        </p>
      </div>

      <p style={{ color: "#B0B0B0", fontSize: 11, marginTop: 20, textAlign: "center" }}>Secured by Supabase Auth</p>
    </div>
  );
}
