import { test } from "node:test";
import assert from "node:assert/strict";
import { tutorialFor, shouldAutoStart, placeTutorial } from "../src/lib/tutorials";
test("AI Growth possui oito etapas sobre elementos reais e conclusão", () => {
  const guide = tutorialFor("/app/ai-growth")!;
  assert.equal(guide.steps.length, 8);
  assert.equal(guide.steps[1].target, '[data-tour="growth-forgotten"]');
  assert.equal(guide.steps[6].target, '[data-tour="growth-rules"]');
  assert.equal(guide.steps[7].target, undefined);
});
test("Progresso salvo impede início automático inclusive após ignorar", () => {
  assert.equal(shouldAutoStart(undefined), true);
  for (const status of ["ignored", "completed", "in_progress"])
    assert.equal(shouldAutoStart(status), false);
  assert.equal(tutorialFor("/entrar"), null);
});
test("Posicionamento mantém painel dentro da tela e fora do alvo quando há espaço", () => {
  const p = placeTutorial({ left: 20, top: 60, right: 220, bottom: 130 }, 390, 800, 320, 220);
  assert.ok(p.top >= 142);
  assert.ok(p.left >= 12);
  assert.ok(p.left + 320 <= 378);
  const above = placeTutorial({ left: 20, top: 600, right: 220, bottom: 680 }, 390, 800, 320, 220);
  assert.ok(above.top + 220 <= 588);
});
