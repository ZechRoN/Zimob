import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

test("projeção pública mais recente preserva cidade/bairro sem endereço ou coordenadas", () => {
  const functions = readdirSync("supabase/migrations")
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .flatMap((name) =>
      [
        ...readFileSync(`supabase/migrations/${name}`, "utf8").matchAll(
          /create or replace function public\.zimob_public_api\(input jsonb\)[\s\S]*?\$\$;/gi,
        ),
      ].map((match) => match[0]),
    );
  const latest = functions.at(-1);
  assert.ok(latest, "função pública deve existir");
  const projection = latest.match(
    /select coalesce\(jsonb_agg\(to_jsonb\(pub\)\)[\s\S]*?from \(\s*select ([\s\S]*?)\s+from public\.property/i,
  )?.[1];
  assert.ok(projection, "catálogo deve usar projeção pública explícita");
  const fields = projection.split(",").map((value) => value.trim());
  assert.ok(fields.includes("city"));
  assert.ok(fields.includes("neighborhood"));
  for (const forbidden of [
    "*",
    "address",
    "street",
    "number",
    "complement",
    "zip",
    "zipcode",
    "postal_code",
    "latitude",
    "longitude",
    "lat",
    "lng",
  ])
    assert.equal(fields.includes(forbidden), false, forbidden);
  assert.match(latest, /select value into property_data from jsonb_array_elements\(properties\)/i);
  assert.match(latest, /'similar',[\s\S]*?from jsonb_array_elements\(properties\)/i);
});

test("páginas públicas não renderizam endereço, mapa ou coordenadas", () => {
  for (const file of [
    "src/routes/imoveis.$slug.tsx",
    "src/routes/imovel.$slug.$id.tsx",
    "src/routes/agendar-visita.$slug.$id.tsx",
    "src/components/public-showcase-layout.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(
      source,
      /\b(?:p|sp|c)\.(?:address|street|number|complement|zip|zipcode|postal_code|latitude|longitude|lat|lng)\b/,
      file,
    );
    assert.doesNotMatch(source, /<iframe|maps\.google|maps\.googleapis|Map placeholder/, file);
  }
});
