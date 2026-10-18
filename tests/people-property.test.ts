import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeDocument, propertyPayload, personPayload } from "../src/lib/people-property";

test("documentos são normalizados sem perder letras de CNPJ", () => {
  assert.equal(normalizeDocument("123.456.789-01"), "12345678901");
  assert.equal(normalizeDocument("ab.cde.123/0001-90"), "ABCDE123000190");
  assert.throws(
    () => personPayload({ kind: "pf", name: "Pessoa", document: "ABC123" }, ["proprietario"]),
    /CPF/,
  );
  assert.equal(
    personPayload({ kind: "pj", name: "Empresa", document: "AB.CDE.123/0001-90" }, ["proprietario"])
      .document,
    "ABCDE123000190",
  );
});

test("edição do imóvel preserva atributos de endereço não editados", () => {
  const original = {
    address: { street: "Rua A", number: "10", complement: "Fundos", custom: "legado", city: "A" },
    photos: ["a.jpg"],
  };
  const result = propertyPayload(
    { title: "Casa", price: "1500.50", type: "casa", transaction: "aluguel", city: "B" },
    original,
  );
  assert.deepEqual(result.address, { ...original.address, city: "B" });
  assert.deepEqual(result.photos, ["a.jpg"]);
  assert.equal(result.price, 1500.5);
  assert.throws(() => propertyPayload({ title: "Casa", price: "-1" }, original), /Preço/);
});

test("pessoas exigem nome, papel e data válida", () => {
  assert.throws(() => personPayload({ kind: "pf", name: " " }, ["locatario"]), /nome/i);
  assert.throws(() => personPayload({ kind: "pf", name: "Pessoa" }, []), /papel/i);
  assert.throws(
    () => personPayload({ kind: "pf", name: "Pessoa", birth_date: "2026-09-31" }, ["locatario"]),
    /data/i,
  );
  assert.throws(() => personPayload({ kind: "pj", name: "Empresa" }, ["intruso"]), /papel/i);
});
