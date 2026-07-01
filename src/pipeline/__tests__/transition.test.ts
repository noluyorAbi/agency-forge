import { describe, it, expect } from "vitest";
import { transition, IllegalTransitionError } from "@/pipeline/transition";
import type { BusinessRecord } from "@/domain/pipeline";

function record(overrides: Partial<BusinessRecord> = {}): BusinessRecord {
  return { id: "b1", slug: "mueller-kfz", status: "discovered", consent: null, history: [], ...overrides };
}

const NOW = "2026-07-01T10:00:00.000Z";

describe("transition", () => {
  it("walks the happy path from discovered to managed", () => {
    let r = record();
    r = transition(r, "preview", { now: NOW });
    expect(r.status).toBe("previewed");
    r = transition(r, "contact", { now: NOW });
    expect(r.status).toBe("contacted");
    r = transition(r, "consent", { now: NOW, consentMethod: "postal-reply" });
    expect(r.status).toBe("consented");
    expect(r.consent).toEqual({ method: "postal-reply", grantedAt: NOW });
    r = transition(r, "publish", { now: NOW });
    expect(r.status).toBe("published");
  });

  it("blocks publish without consent, even from an otherwise-plausible status", () => {
    const r = record({ status: "contacted" });
    expect(() => transition(r, "publish", { now: NOW })).toThrow(IllegalTransitionError);
    expect(() => transition(r, "publish", { now: NOW })).toThrow(/consent/i);
  });

  it("blocks publish even if consent was later revoked by moving to declined", () => {
    const consented = record({
      status: "consented",
      consent: { method: "postal-reply", grantedAt: NOW },
    });
    const declined = transition(consented, "decline", { now: NOW });
    expect(declined.status).toBe("declined");
    expect(() => transition(declined, "publish", { now: NOW })).toThrow(IllegalTransitionError);
  });

  it("rejects a transition not defined for the current status", () => {
    const r = record({ status: "discovered" });
    expect(() => transition(r, "publish", { now: NOW })).toThrow(IllegalTransitionError);
  });

  it("requires a consentMethod when recording consent", () => {
    const r = record({ status: "contacted" });
    expect(() => transition(r, "consent", { now: NOW })).toThrow(/consentMethod/);
  });

  it("appends every transition to history", () => {
    let r = record();
    r = transition(r, "preview", { now: NOW });
    r = transition(r, "contact", { now: NOW });
    expect(r.history.map((h) => h.action)).toEqual(["preview", "contact"]);
  });

  it("suppress and reactivate are always available (opt-out handling)", () => {
    const r = record({ status: "contacted" });
    const suppressed = transition(r, "suppress", { now: NOW });
    expect(suppressed.status).toBe("suppressed");
    const reactivated = transition(suppressed, "reactivate", { now: NOW });
    expect(reactivated.status).toBe("discovered");
  });
});
