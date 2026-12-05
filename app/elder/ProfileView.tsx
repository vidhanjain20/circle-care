"use client";
import { ACCESS_OPTIONS, type ElderProfile, type GenderPref } from "./profile";
import { Btn, Card, FOCUS } from "./ui";

const field = `w-full rounded-xl border-[3px] border-[#1a1a1a] bg-white p-3 text-[1em] text-[#1a1a1a] ${FOCUS}`;

export function helperPreview(p: ElderProfile): string[] {
  const lines: string[] = [];
  p.conditions.forEach((c) => {
    if (c.condition.trim()) lines.push(`${c.condition.trim()}${c.whatToExpect.trim() ? `: ${c.whatToExpect.trim()}` : ""}`);
  });
  if (p.personalNeeds.trim()) lines.push(p.personalNeeds.trim());
  const acc = ACCESS_OPTIONS.filter((o) => p.accessibility[o.key]).map((o) => o.label);
  if (acc.length) lines.push(`Accessibility: ${acc.join(", ")}.`);
  if (p.accessibilityNote.trim()) lines.push(p.accessibilityNote.trim());
  return lines;
}

export default function ProfileView({
  profile,
  onChange,
  onBack,
  tall,
}: {
  profile: ElderProfile;
  onChange: (p: ElderProfile) => void;
  onBack: () => void;
  tall: boolean;
}) {
  const set = (patch: Partial<ElderProfile>) => onChange({ ...profile, ...patch });
  const preview = helperPreview(profile);
  const gap = tall ? "gap-8" : "gap-6";
  return (
    <div className={`flex flex-col ${gap}`}>
      <h1 className="text-[1.8em] font-extrabold leading-tight">My details</h1>
      <p>Changes are saved on this device as you type.</p>

      <Card>
        <h2 className="text-[1.3em] font-bold mb-3">About me</h2>
        <div className="flex flex-col gap-4">
          <label className="block">
            <span className="font-bold">Name</span>
            <input className={field} value={profile.name} onChange={(e) => set({ name: e.target.value })} />
          </label>
          <label className="block">
            <span className="font-bold">Age</span>
            <input
              className={field}
              inputMode="numeric"
              value={Number.isFinite(profile.age) ? String(profile.age) : ""}
              onChange={(e) => set({ age: parseInt(e.target.value.replace(/\D/g, ""), 10) })}
            />
          </label>
          <label className="block">
            <span className="font-bold">Gender (you can leave this empty)</span>
            <input className={field} value={profile.gender ?? ""} onChange={(e) => set({ gender: e.target.value })} />
          </label>
        </div>
      </Card>

      <Card>
        <h2 className="text-[1.3em] font-bold">Health conditions</h2>
        <p className="mb-3">Optional. Saved on this device only. Helpers cannot see it yet.</p>
        <div className="flex flex-col gap-5">
          {profile.conditions.map((c, i) => (
            <div key={i} className="flex flex-col gap-3 border-t-[3px] border-[#1a1a1a] pt-4">
              <label className="block">
                <span className="font-bold">Condition</span>
                <input
                  className={field}
                  value={c.condition}
                  onChange={(e) =>
                    set({ conditions: profile.conditions.map((x, j) => (j === i ? { ...x, condition: e.target.value } : x)) })
                  }
                />
              </label>
              <label className="block">
                <span className="font-bold">What to expect</span>
                <textarea
                  rows={3}
                  className={field}
                  value={c.whatToExpect}
                  onChange={(e) =>
                    set({ conditions: profile.conditions.map((x, j) => (j === i ? { ...x, whatToExpect: e.target.value } : x)) })
                  }
                />
              </label>
              <Btn tall={tall} variant="secondary" onClick={() => set({ conditions: profile.conditions.filter((_, j) => j !== i) })}>
                <span aria-hidden>🗑️</span> Remove this one
              </Btn>
            </div>
          ))}
          <Btn tall={tall} variant="secondary" onClick={() => set({ conditions: [...profile.conditions, { condition: "", whatToExpect: "" }] })}>
            <span aria-hidden>➕</span> Add a condition
          </Btn>
        </div>
      </Card>

      <Card>
        <h2 className="text-[1.3em] font-bold mb-3">Personal needs</h2>
        <label className="block">
          <span className="sr-only">Personal needs</span>
          <textarea rows={4} className={field} value={profile.personalNeeds} onChange={(e) => set({ personalNeeds: e.target.value })} />
        </label>
      </Card>

      <Card>
        <h2 className="text-[1.3em] font-bold mb-3">Accessibility needs</h2>
        <div className="flex flex-col gap-3">
          {ACCESS_OPTIONS.map((o) => (
            <label key={o.key} className="flex items-center gap-4" style={{ minHeight: tall ? 80 : 64 }}>
              <input
                type="checkbox"
                className={`h-9 w-9 shrink-0 accent-[#0b3d91] ${FOCUS}`}
                checked={profile.accessibility[o.key]}
                onChange={(e) => set({ accessibility: { ...profile.accessibility, [o.key]: e.target.checked } })}
              />
              <span className="font-bold">{o.label}</span>
            </label>
          ))}
          <label className="block">
            <span className="font-bold">Anything else about this</span>
            <textarea rows={3} className={field} value={profile.accessibilityNote} onChange={(e) => set({ accessibilityNote: e.target.value })} />
          </label>
        </div>
      </Card>

      <Card>
        <h2 className="text-[1.3em] font-bold mb-3">Who can help</h2>
        <fieldset className="mb-5">
          <legend className="font-bold mb-2">Happy for community volunteers to help?</legend>
          <div className="flex flex-col gap-2">
            {[true, false].map((v) => (
              <label key={String(v)} className="flex items-center gap-4" style={{ minHeight: tall ? 80 : 64 }}>
                <input type="radio" name="community" className={`h-8 w-8 accent-[#0b3d91] ${FOCUS}`} checked={profile.communityOk === v} onChange={() => set({ communityOk: v })} />
                <span className="font-bold">{v ? "Yes" : "No"}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="font-bold">Do you prefer helpers of a particular gender?</legend>
          <p className="mb-2">Only used if you choose one.</p>
          <div className="flex flex-col gap-2">
            {([["none", "No preference"], ["women", "Women"], ["men", "Men"]] as [GenderPref, string][]).map(([v, label]) => (
              <label key={v} className="flex items-center gap-4" style={{ minHeight: tall ? 80 : 64 }}>
                <input type="radio" name="genderpref" className={`h-8 w-8 accent-[#0b3d91] ${FOCUS}`} checked={profile.genderPref === v} onChange={() => set({ genderPref: v })} />
                <span className="font-bold">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="bg-[#f1ece2]">
        <h2 className="text-[1.3em] font-bold mb-3">Preview: what a helper could see (not shared yet)</h2>
        {preview.length === 0 ? (
          <p>Nothing yet.</p>
        ) : (
          <ul className="list-disc pl-6 flex flex-col gap-2">
            {preview.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        )}
      </Card>

      <Btn tall={tall} onClick={onBack}>
        <span aria-hidden>✅</span> Done
      </Btn>
    </div>
  );
}
