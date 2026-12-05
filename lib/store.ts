import { seedState } from "./seed";
import type { State } from "./types";

const g = globalThis as typeof globalThis & { circleState?: State };

export function getState(): State {
  return (g.circleState ??= seedState(Date.now()));
}

export function resetState(): State {
  return (g.circleState = seedState(Date.now()));
}
