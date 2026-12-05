import { z } from "zod";
import { contextSchema, policy, type Context, type Task } from "./contracts";
import { notificationAllowed } from "./recommend";

export type CheckinProposal = { id: string; elderId: string; source: "explicit" | "contact_interval" | "scheduled" | "monitoring"; task: Task; text: string; why: string; observationId?: string; group: "main" | "due_checkin_unknown_history"; actions: string[]; requiresApproval: true; simulated: true };

/** Generate proposals only. Recording a proposal delivery requires an explicit command. */
export function suggestCheckins(context: Context, now: number) {
  z.number().finite().nonnegative().parse(now);
  const ctx = contextSchema.parse(context);
  const proposals: CheckinProposal[] = [];
  const rejectedObservations: { id: string; reason: string }[] = [];
  const contactHistory = ctx.elders.map(elder => {
    const contact = ctx.interactions.filter(i => i.elderId === elder.id && (i.type === "confirmed_contact" || i.type === "completed") && i.at <= now);
    const days = contact.length ? (now - Math.max(...contact.map(i => i.at))) / 86_400_000 : null;
    return { elderId: elder.id, days, reason: days === null ? "NO_CONFIRMED_CONTACT" : "CONFIRMED_RECORDED_CONTACT" };
  });
  for (const elder of ctx.elders) {
    const history = contactHistory.find(h => h.elderId === elder.id)!;
    const explicit = elder.companyRequestedAt !== undefined && elder.companyRequestedAt <= now;
    const scheduled = elder.scheduledCheckinAt !== undefined && elder.scheduledCheckinAt <= now;
    const candidates: { source: CheckinProposal["source"]; observationId?: string; task: Task; at: number }[] = [];
    if (explicit) candidates.push({ source: "explicit", task: "conversation", at: elder.companyRequestedAt! });
    if (scheduled) candidates.push({ source: "scheduled", task: "conversation", at: elder.scheduledCheckinAt! });
    for (const observation of ctx.observations.filter(o => o.elderId === elder.id)) {
      const reason = !observation.sourcePermission ? "SOURCE_PERMISSION_MISSING" : observation.expiresAt <= now || observation.recordedAt > now || observation.interval.end > observation.recordedAt ? "OBSERVATION_STALE_OR_INVALID" : observation.coverage < policy.monitoringCoverage ? "INSUFFICIENT_COVERAGE" : ctx.proposalHistory.some(p => p.observationId === observation.id) ? "OBSERVATION_ALREADY_USED" : null;
      if (reason) { rejectedObservations.push({ id: observation.id, reason }); continue; }
      candidates.push({ source: "monitoring", observationId: observation.id, task: observation.type === "meal_support_prompt" ? "meal_preparation" : "conversation", at: observation.recordedAt });
    }
    if (history.days !== null && history.days >= policy.contactDays) candidates.push({ source: "contact_interval", task: "conversation", at: now });
    if (elder.suggestionsPaused) continue;
    const candidate = candidates.find(c => {
      const proposalId = `${elder.id}:${c.source}:${c.observationId ?? c.at}`;
      return !ctx.proposalHistory.some(p => p.id === proposalId) && (c.source === "explicit" || notificationAllowed(ctx, elder, "proposal", elder.id, now));
    });
    if (!candidate) continue;
    const meal = candidate.task === "meal_preparation";
    proposals.push({ id: `${elder.id}:${candidate.source}:${candidate.observationId ?? candidate.at}`, elderId: elder.id, source: candidate.source, task: candidate.task,
      text: meal ? "Would you like help preparing a meal today?" : "Would you like some company over lunch or a short call?",
      why: candidate.source === "explicit" ? "You asked for company. You can change or dismiss this suggestion." : candidate.source === "monitoring" ? "A consented, simulated activity observation met a demo rule. Recorded activity and contact information may be incomplete." : candidate.source === "scheduled" ? "You enabled this check-in. Recorded contact information may be incomplete." : `${Math.floor(history.days!)} days since the last confirmed recorded contact. Records may be incomplete. This is a demo interval, not a health assessment.`,
      ...(candidate.observationId ? { observationId: candidate.observationId } : {}), group: history.days === null && candidate.source === "scheduled" ? "due_checkin_unknown_history" : "main", actions: ["Not now", "Change suggestion", "Pause suggestions"], requiresApproval: true, simulated: true });
  }
  return { evaluatedAt: now, policyVersion: policy.version, proposals, contactHistory, rejectedObservations };
}

const queueItem = z.object({ elderId: z.string(), approvedAt: z.number().finite().nonnegative(), explicit: z.boolean(), contactDays: z.number().finite().nonnegative().nullable(), scheduled: z.boolean().optional() });
export function approvedCheckinQueue(items: z.infer<typeof queueItem>[]) {
  const parsed = z.array(queueItem).parse(items);
  const sort = (a: z.infer<typeof queueItem>, b: z.infer<typeof queueItem>) => Number(b.explicit) - Number(a.explicit) || (b.contactDays ?? -Infinity) - (a.contactDays ?? -Infinity) || a.approvedAt - b.approvedAt || a.elderId.localeCompare(b.elderId);
  return { main: parsed.filter(i => i.explicit || i.contactDays !== null).sort(sort), dueCheckinUnknownHistory: parsed.filter(i => !i.explicit && i.contactDays === null && i.scheduled).sort(sort), unknown: parsed.filter(i => !i.explicit && i.contactDays === null && !i.scheduled).sort(sort) };
}
