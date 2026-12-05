// STARTER. Owner: Veer. Keyword rule that runs before any AI. It will not catch everything.
const EMERGENCY = /\b(fall|falls|fell|fallen|chest pains?|can['’]?t breathe|cannot breathe|bleeding|stroke)\b/i;

export function isEmergency(text: string): boolean {
  return EMERGENCY.test(text);
}
