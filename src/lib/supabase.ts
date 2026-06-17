import { createClient } from "@supabase/supabase-js";
import { projectId, publicAnonKey } from "/utils/supabase/info";

export const supabase = createClient(
  `https://${projectId}.supabase.co`,
  publicAnonKey
);

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function signUp(email: string, password: string, fullName: string, occupation: string) {
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, occupation } },
  });
  if (error) return { user: null, error: error.message };
  if (data.user) {
    await supabase.from("profiles").upsert({
      id: data.user.id,
      full_name: fullName,
      username: email.split("@")[0],
      occupation,
      updated_at: new Date().toISOString(),
    });
  }
  return { user: data.user, error: null };
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { user: null, error: error.message };
  return { user: data.user, error: null };
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.href },
  });
  return { error: error?.message ?? null };
}

export async function signOut() {
  await supabase.auth.signOut();
}

export function isGoogleUser(user: { app_metadata?: Record<string, unknown> } | null) {
  return user?.app_metadata?.provider === "google";
}

// ── Profile ───────────────────────────────────────────────────────────────────

export interface Profile {
  id: string;
  full_name: string;
  username: string;
  occupation: string;
  avatar_url: string | null;
  updated_at: string;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
  return data;
}

export async function updateProfile(userId: string, updates: Partial<Profile>) {
  const { error } = await supabase.from("profiles").upsert({
    id: userId, ...updates, updated_at: new Date().toISOString(),
  });
  return { error: error?.message ?? null };
}

export async function uploadAvatar(userId: string, file: File): Promise<{ url: string | null; error: string | null }> {
  // Always use .jpg so upsert reliably overwrites the same path
  const path = `${userId}/avatar.jpg`;

  // Convert to jpeg blob for consistent format
  let uploadFile: File | Blob = file;
  if (file.type !== "image/jpeg") {
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width; canvas.height = bitmap.height;
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
      uploadFile = await new Promise<Blob>(res => canvas.toBlob(b => res(b!), "image/jpeg", 0.92));
    } catch {
      // Fall back to original file if conversion fails
      uploadFile = file;
    }
  }

  const { error } = await supabase.storage.from("avatars").upload(path, uploadFile, {
    upsert: true,
    contentType: "image/jpeg",
    cacheControl: "3600",
  });
  if (error) return { url: null, error: error.message };

  // Bust cache so the new image loads immediately
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const publicUrl = `${data.publicUrl}?t=${Date.now()}`;
  await updateProfile(userId, { avatar_url: publicUrl });
  return { url: publicUrl, error: null };
}

// ── Mood Logs ─────────────────────────────────────────────────────────────────

export type MoodType = "Happy" | "Calm" | "Anxious" | "Stressed" | "Tired";

export interface MoodLog {
  id: number;
  created_at: string;
  user_id: string;
  mood_type: MoodType;
  notes: string;
}

export async function logMood(userId: string, mood_type: MoodType, notes = "") {
  const { error } = await supabase.from("mood_logs").insert({ user_id: userId, mood_type, notes });
  return { error: error?.message ?? null };
}

export async function getMoodLogs(userId: string, days = 7): Promise<MoodLog[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const { data } = await supabase
    .from("mood_logs").select("*").eq("user_id", userId)
    .gte("created_at", since.toISOString()).order("created_at", { ascending: true });
  return data ?? [];
}

export async function getMoodCheckInCount(userId: string): Promise<number> {
  const { count } = await supabase
    .from("mood_logs").select("*", { count: "exact", head: true }).eq("user_id", userId);
  return count ?? 0;
}

// ── Journal Entries ───────────────────────────────────────────────────────────

export interface JournalEntryRow {
  id: number;
  created_at: string;
  user_id: string;
  title: string;
  content: string;
  mood_tag: string;
}

export async function getJournalEntries(userId: string): Promise<JournalEntryRow[]> {
  const { data } = await supabase
    .from("journal_entries").select("*").eq("user_id", userId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function saveJournalEntry(userId: string, title: string, content: string, mood_tag: string) {
  const { error } = await supabase.from("journal_entries").insert({ user_id: userId, title, content, mood_tag });
  return { error: error?.message ?? null };
}

export async function deleteJournalEntry(id: number) {
  const { error } = await supabase.from("journal_entries").delete().eq("id", id);
  return { error: error?.message ?? null };
}

export async function getJournalStreak(userId: string): Promise<number> {
  const { data } = await supabase
    .from("journal_entries").select("created_at").eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (!data || data.length === 0) return 0;
  let streak = 0;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const seen = new Set(data.map(r => new Date(r.created_at).toDateString()));
  for (let i = 0; i <= 365; i++) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    if (seen.has(d.toDateString())) streak++;
    else if (i > 0) break;
  }
  return streak;
}
