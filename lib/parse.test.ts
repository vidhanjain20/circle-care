import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { aiParse } = vi.hoisted(() => ({ aiParse: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { parse: aiParse }; } }));

import { healthNote } from "./health";
import { draftInvite, keywordParse, parseRequest } from "./parse";
import { seedState } from "./seed";

const person = (id: string) => seedState(0).people.find((p) => p.id === id)!;

beforeEach(() => { delete process.env.ANTHROPIC_API_KEY; aiParse.mockReset(); });
afterEach(() => { delete process.env.ANTHROPIC_API_KEY; });

describe("keyword parser", () => {
  it.each([
    ["I'm out of milk", "errand"],
    ["Can you collect my prescription?", "errand"],
    ["Please collect my insulin from the chemist", "errand"],
    ["I'd like a chat", "call"],
    ["Can someone ring me", "call"],
    ["I'm lonely", "call"],
    ["I'd like some company, a chat please", "call"],
    ["Can someone come round?", "visit"],
    ["Could someone call round", "visit"],
    ["Sit with me while I check my blood pressure", "health_support"],
    ["I have tremors", "visit"],
    ["My hands are shaking, can you get me milk", "errand"],
  ])("%s -> %s", (text, kind) => {
    const parsed = keywordParse(text);
    expect(parsed.needsClarification).toBeUndefined();
    expect(parsed.kind).toBe(kind);
    expect(parsed.message).toBe(text);
  });

  it("asks when it cannot tell", () => {
    expect(keywordParse("Help").needsClarification).toMatch(/fetched, a visit, or a chat/);
  });

  it.each(["Give me my injection", "Can you change my dressing", "Give me my tablets"])("refuses clinical task: %s", (text) => {
    expect(keywordParse(text).needsClarification).toMatch(/medical tasks/);
  });
});

describe("health note", () => {
  it("explains tremor without diagnosing", () => {
    const note = healthNote("I have tremors")!;
    expect(note).toMatch(/cannot tell/);
    expect(note).toMatch(/GP/);
    expect(note).toMatch(/999/);
    expect(note).not.toMatch(/Parkinson/);
  });
  it("covers dizziness", () => expect(healthNote("I feel dizzy")).toMatch(/dizzy/));
  it("is silent otherwise", () => expect(healthNote("I'm out of milk")).toBeNull());
});

describe("invites", () => {
  it("words the ask for the relationship", async () => {
    const parsed = keywordParse("I'm out of milk");
    expect(await draftInvite(parsed, person("nikki"))).toBe(`Hi Nikki, your neighbour Gerald asked: "I'm out of milk" Can you help?`);
    expect(await draftInvite(parsed, person("priya"))).toContain("your dad");
  });
  it("adds the health note for the helper", async () => {
    expect(await draftInvite(keywordParse("I have tremors"), person("nikki"))).toContain("Health note");
  });
});

describe("AI parsing", () => {
  it("uses the AI answer and keeps Gerald's own words", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    aiParse.mockResolvedValue({ parsed_output: { kind: "errand", title: "Milk", needsClarification: null } });
    expect(await parseRequest("the fridge is empty")).toEqual({ kind: "errand", title: "Milk", message: "the fridge is empty" });
  });
  it("falls back to keywords when the AI fails", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    aiParse.mockRejectedValue(new Error("down"));
    expect((await parseRequest("I'd like a chat")).kind).toBe("call");
  });
  it("falls back when the AI returns nothing usable", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    aiParse.mockResolvedValue({ parsed_output: null });
    expect((await parseRequest("I'm out of milk")).kind).toBe("errand");
  });
  it("never sends clinical tasks to the AI", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    expect((await parseRequest("Give me my injection")).needsClarification).toBeDefined();
    expect(aiParse).not.toHaveBeenCalled();
  });
});
