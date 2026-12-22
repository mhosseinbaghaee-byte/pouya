import type { Level } from "./topics";
import type { AssistantId } from "./assistants";

const PROFILE_KEY = "pouya-profile-v1";
const ACCOUNT_KEY = "pouya-account-v1";

export type UserProfile = {
  displayName: string;
  level: Level;
  goals: string[];
  preferredAssistantId: AssistantId | "";
  voiceOn: boolean;
  dailyReminder: boolean;
  updatedAt: string;
};

export type LocalAccount = {
  opened: boolean;
  email: string;
  name: string;
  phone: string;
  createdAt: string;
};

const DEFAULT_PROFILE: UserProfile = {
  displayName: "",
  level: "teen",
  goals: [],
  preferredAssistantId: "",
  voiceOn: false,
  dailyReminder: false,
  updatedAt: new Date(0).toISOString(),
};

const DEFAULT_ACCOUNT: LocalAccount = {
  opened: false,
  email: "",
  name: "",
  phone: "",
  createdAt: "",
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(raw) as object) } as T;
  } catch {
    return fallback;
  }
}

export function loadProfile(): UserProfile {
  if (typeof window === "undefined") return { ...DEFAULT_PROFILE };
  return safeParse(localStorage.getItem(PROFILE_KEY), { ...DEFAULT_PROFILE });
}

export function saveProfile(patch: Partial<UserProfile>): UserProfile {
  const next: UserProfile = {
    ...loadProfile(),
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  } catch {
    /* quota / blocked */
  }
  return next;
}

export function loadAccount(): LocalAccount {
  if (typeof window === "undefined") return { ...DEFAULT_ACCOUNT };
  return safeParse(localStorage.getItem(ACCOUNT_KEY), { ...DEFAULT_ACCOUNT });
}

export function openAccount(input: { name: string; email: string; phone?: string }): LocalAccount {
  const next: LocalAccount = {
    opened: true,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: (input.phone || "").trim(),
    createdAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(next));
  } catch {
    /* quota / blocked */
  }
  if (next.name) saveProfile({ displayName: next.name });
  return next;
}

export const GOAL_OPTIONS = [
  "زبان خارجی",
  "علوم و کنکور",
  "مهارت مطالعه",
  "اطلاعات عمومی",
  "ریاضی",
  "تاریخ و فرهنگ",
] as const;
