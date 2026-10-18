import { test } from "node:test";
import assert from "node:assert/strict";
import { quoteAmountCents } from "../src/lib/portal-quotes";

test("Orçamento preserva centavos e rejeita valor ambíguo ou inválido", () => {
  assert.equal(quoteAmountCents("350,01"), 35001);
  assert.equal(quoteAmountCents("0.10"), 10);
  assert.equal(quoteAmountCents("125"), 12500);
  for (const value of ["0", "-1", "1.000,00", "1e3", "NaN", "12,345", "10000000"])
    assert.throws(() => quoteAmountCents(value));
});
