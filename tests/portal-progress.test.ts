import test from "node:test";
import assert from "node:assert/strict";
import { portalProgress } from "../src/lib/portal-progress";

test("Andamento no portal: situação atual, prazo e conclusão sem presumir histórico", () => {
  assert.equal(portalProgress("working", "2026-10-10", "2026-10-11").overdue, true);
  assert.equal(portalProgress("scheduled", "2026-10-11", "2026-10-11").overdue, false);
  assert.equal(portalProgress("completed", "2026-10-10", "2026-10-11").overdue, false);
  assert.equal(portalProgress("open", null, "2026-10-11").stage, 0);
  assert.equal(portalProgress("waiting_owner", null, "2026-10-11").stage, 1);
  assert.equal(portalProgress("working", null, "2026-10-11").stage, 2);
  assert.equal(portalProgress("completed", null, "2026-10-11").stage, 3);
  assert.equal(portalProgress("future_status", null, "2026-10-11").stage, null);
});
