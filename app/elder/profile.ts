// Fictional demo profile for Gerald. Exported so it can later move into shared State.
export type AccessKey = "sight" | "hearing" | "mobility" | "dexterity" | "memory";
export type GenderPref = "none" | "women" | "men";
export type ElderProfile = {
  name: string;
  age: number;
  gender?: string;
  conditions: { condition: string; whatToExpect: string }[];
  personalNeeds: string;
  accessibility: Record<AccessKey, boolean>;
  accessibilityNote: string;
  communityOk: boolean;
  genderPref: GenderPref;
};

export const ACCESS_OPTIONS: { key: AccessKey; label: string }[] = [
  { key: "sight", label: "Sight (low vision)" },
  { key: "hearing", label: "Hearing" },
  { key: "mobility", label: "Mobility" },
  { key: "dexterity", label: "Dexterity / hand tremor" },
  { key: "memory", label: "Memory" },
];

export const MOCK_PROFILE: ElderProfile = {
  name: "Gerald",
  age: 80,
  gender: "Male",
  conditions: [
    {
      condition: "Parkinson's (mild)",
      whatToExpect:
        "My hands may shake and I can be slow to get to the door, so please knock and give me a minute.",
    },
    { condition: "Arthritis in hands", whatToExpect: "I find jars and small buttons hard." },
  ],
  personalNeeds: "I prefer visits in the morning. I like a cup of tea and a chat about football.",
  accessibility: { sight: true, hearing: false, mobility: true, dexterity: true, memory: false },
  accessibilityNote: "I walk with a stick and can't reach high shelves.",
  communityOk: true,
  genderPref: "none",
};

const KEY = "circle.elderProfile";

export function loadProfile(): ElderProfile {
  if (typeof window === "undefined") return MOCK_PROFILE;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return MOCK_PROFILE;
    const p = JSON.parse(raw) as Partial<ElderProfile>;
    return {
      ...MOCK_PROFILE,
      ...p,
      accessibility: { ...MOCK_PROFILE.accessibility, ...(p.accessibility ?? {}) },
      conditions: Array.isArray(p.conditions) ? p.conditions : MOCK_PROFILE.conditions,
    };
  } catch {
    return MOCK_PROFILE;
  }
}

export function saveProfile(p: ElderProfile): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable: keep working in memory */
  }
}
