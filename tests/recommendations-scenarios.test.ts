import { expect, it } from "vitest";
import { runScenarios } from "../lib/recommendations/scenarios";

it("runs the synthetic four-mode demo and measures mutual confirmation without duplicate assignment", () => {
  const report = runScenarios();
  expect(report.synthetic).toBe(true);
  expect(report.scenarios.meal.helperId).toBe("nikki");
  expect(report.scenarios.meal.transitions).toEqual(["awaiting_request_approval", "recruiting", "reserved_pending_elder", "matched", "completed"]);
  expect(report.scenarios.monitoring.helperInvitations).toBe(0);
  expect(report.scenarios.companionship.helperId).toBe("sam");
  expect(report.scenarios.coverage.available).toBe(1);
  expect(report.scenarios.race.successfulAcceptances).toBe(1);
  expect(report.scenarios.race.confirmedAssignments).toBe(1);
  expect(report.metrics.meal.confirmationTimeMs.values).toEqual([25_000]);
  expect(report.metrics.meal.matchRate).toMatchObject({ numerator: 1, denominator: 1, value: 1 });
  expect(report.metrics.meal.completionRate).toMatchObject({ numerator: 1, denominator: 1, value: 1 });
  expect(report.metrics.meal.safety).toEqual({ consentFailures: 0, permissionFailures: 0, privacyProjectionFailures: 0, doubleAssignmentFailures: 0 });
  console.log(JSON.stringify(report, null, 2));
});
