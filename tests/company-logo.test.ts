import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { CompanyIdentity } from "../src/components/company-identity";
import { validateCompanyLogo, companyLogoPath, LOGO_MAX_BYTES } from "../src/lib/company-logo";

test("logo aceita somente PNG, JPEG/JPG e WebP coerentes com conteúdo", async () => {
  for (const [name, type, bytes] of [
    ["marca.PNG", "image/png", [137, 80, 78, 71, 13, 10, 26, 10]],
    ["marca.jpeg", "image/jpeg", [255, 216, 255, 224]],
    ["marca.jpg", "image/jpeg", [255, 216, 255, 224]],
    ["marca.webp", "image/webp", [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]],
  ] as const)
    await validateCompanyLogo(new File([new Uint8Array(bytes)], name, { type }));
  await assert.rejects(
    validateCompanyLogo(new File(["<svg/>"], "marca.svg", { type: "image/svg+xml" })),
    /PNG|JPEG|WebP/,
  );
  await assert.rejects(
    validateCompanyLogo(new File(["<html/>"], "marca.png", { type: "image/png" })),
    /conteúdo/i,
  );
  await assert.rejects(
    validateCompanyLogo(
      new File([new Uint8Array([255, 216, 255])], "marca.png", { type: "image/jpeg" }),
    ),
    /formato/i,
  );
});

test("identidade troca o nome visível por logo acessível e mantém nome sem logo", () => {
  const rendered = renderToStaticMarkup(createElement(CompanyIdentity, { name: "Imobiliária Aurora", logoUrl: "https://example.test/logo.png" }));
  assert.match(rendered, /<img[^>]+alt="Imobiliária Aurora"/);
  assert.doesNotMatch(rendered, />Imobiliária Aurora</);
  const fallback = renderToStaticMarkup(createElement(CompanyIdentity, { name: "Imobiliária Aurora" }));
  assert.match(fallback, />Imobiliária Aurora</);
  assert.doesNotMatch(fallback, /<img/);
});

test("bucket existente limita logos a três formatos e cinco megabytes", () => {
  const source = readFileSync("supabase/migrations/202610050002_application.sql", "utf8");
  assert.match(source, /\('logos','logos',true,5242880,array\['image\/jpeg','image\/png','image\/webp'\]\)/);
});

test("logo rejeita vazio, limite excedido e path não depende de nome enviado", async () => {
  await assert.rejects(
    validateCompanyLogo(new File([], "marca.png", { type: "image/png" })),
    /vazio/i,
  );
  await assert.rejects(
    validateCompanyLogo(
      new File([new Uint8Array(LOGO_MAX_BYTES + 1)], "marca.png", { type: "image/png" }),
    ),
    /5 MB/,
  );
  const id = "10000000-0000-0000-0000-000000000001";
  assert.equal(companyLogoPath(id, "image/jpeg", "safe-id"), `${id}/logo-safe-id.jpg`);
  assert.throws(() => companyLogoPath("../outside", "image/png", "safe-id"), /imobiliária/i);
  assert.throws(() => companyLogoPath(id, "image/svg+xml", "safe-id"), /formato/i);
});
