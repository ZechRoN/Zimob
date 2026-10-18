import test from "node:test";
import assert from "node:assert/strict";
import { serviceUpdateMessage } from "../src/lib/portal-service-update";

test("Resposta do proprietário distingue disponibilidade de agendamento e relato de decisão", () => {
  const input = {
    kind: "availability",
    date: "2026-10-14",
    time: "09:00",
    provider: "",
    details: "Posso receber o prestador neste horário.",
  };
  assert.match(serviceUpdateMessage(input), /Disponibilidade sugerida pelo proprietário/);
  assert.throws(() => serviceUpdateMessage({ ...input, time: "" }));
  assert.throws(() => serviceUpdateMessage({ ...input, date: "" }));
  assert.match(
    serviceUpdateMessage({ ...input, kind: "unresolved", date: "", time: "" }),
    /Problema ainda não resolvido/,
  );
  assert.match(
    serviceUpdateMessage({ ...input, kind: "checked", date: "", time: "" }),
    /Conferência relatada pelo proprietário/,
  );
});

test("Atualização de serviço preserva data local e exige visita completa", () => {
  const input = {
    kind: "visit",
    date: "2028-02-29",
    time: "09:30",
    provider: "Oficina",
    details: "Troca da torneira",
  };
  const message = serviceUpdateMessage(input);
  assert.match(message, /29\/02\/2028.*09:30/);
  assert.match(message, /Oficina/);
  assert.match(message, /Troca da torneira/);
  for (const patch of [
    { date: "2027-02-29" },
    { date: "" },
    { time: "24:00" },
    { provider: "" },
    { kind: "invalid" },
    { details: "a" },
  ]) {
    assert.throws(() => serviceUpdateMessage({ ...input, ...patch }));
  }
  assert.throws(() => serviceUpdateMessage({ ...input, details: "a".repeat(5000) }));
  assert.match(
    serviceUpdateMessage({
      kind: "progress",
      date: "",
      time: "",
      provider: "",
      details: "Serviço em andamento",
    }),
    /Andamento do serviço/,
  );
  assert.match(
    serviceUpdateMessage({
      kind: "completion",
      date: "2026-10-11",
      time: "",
      provider: "",
      details: "Torneira substituída",
    }),
    /Conclusão informada pela imobiliária/,
  );
});
