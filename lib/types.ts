export type Tier = 1 | 2 | 3;
export type Kind = "call" | "errand" | "visit" | "health_support";
export type Person = {
  id: string; name: string; relationship: string; tier: Tier; km: number;
  available: boolean; skills: string[]; dbsChecked: boolean;
  verifiedProfessional: boolean; lastAskedAt?: number; lastContactAt?: number;
};
export type Candidate = { personId: string; eligible: boolean; score: number; reasons: string[] };
export type Invite = { personId: string; wave: number; message: string; status: "asked" | "accepted" | "declined" | "covered" | "expired" };
export type Parsed = { kind: Kind; title: string; message: string; needsClarification?: string };
export type HelpRequest = Parsed & {
  id: string; originalText: string; createdAt: number; acceptedAt?: number;
  status: "matching" | "accepted" | "done" | "unfilled";
  candidates: Candidate[]; invites: Invite[]; thankYou?: string;
  /** Circle invited people to offer a visit; Gerald did not ask. `welcome` is Gerald's answer to the offer. */
  reachOut?: boolean; welcome?: "yes" | "no";
};
export type State = { elder: { id: string; name: string; age: number }; people: Person[]; requests: HelpRequest[]; log: string[] };
