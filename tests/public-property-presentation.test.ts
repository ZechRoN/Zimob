import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { propertySpecs } from "../src/lib/public-property";
import { PublicPropertySpecs } from "../src/components/public-property-specs";
import { PublicPropertyCard } from "../src/components/public-property-card";

test("Características públicas exibem os valores com unidade e preferem área útil", () => {
  const property = { bedrooms: 3, bathrooms: 2, area_useful: 145.5, area_total: 200, parking: 1 };
  assert.equal(propertySpecs(property)[2].value, 145.5);
  assert.equal(propertySpecs(property)[2].label, "Área útil");
  const markup = renderToStaticMarkup(createElement(PublicPropertySpecs, {property}));
  for (const label of ["Quartos", "Banheiros", "Área útil", "Vagas"]) assert.ok(markup.includes(label));
  assert.ok(markup.includes("145,5"));
  assert.ok(markup.includes("m²"));
  assert.equal((markup.match(/<svg/g) || []).length, 4);
});

test("Características ausentes não são inventadas e área total é identificada", () => {
  const specs = propertySpecs({ bedrooms: null, bathrooms: -1, area_useful: "", area_total: "80", parking: NaN });
  assert.deepEqual(specs.map(spec => spec.value), [null, null, 80, null]);
  assert.equal(specs[2].label, "Área total");
  const markup = renderToStaticMarkup(createElement(PublicPropertySpecs, {property:{}}));
  assert.equal((markup.match(/Não informado/g) || []).length, 4);
  assert.ok(!markup.includes("NaN"));
});

test("Card mantém link público e valor com condomínio sem publicar endereço privado", () => {
  const markup = renderToStaticMarkup(createElement(PublicPropertyCard, {
    property: {id:"id",title:"Casa exemplo",price:2000,condo_fee:400,transaction:"aluguel",city:"Fortaleza",bedrooms:2,bathrooms:1,area_useful:80,address:{street:"SEGREDO-123"}},
    slug:"imobiliaria",priceMode:"withCondo",onOpen:()=>{},
  }));
  assert.ok(markup.includes('href="/imovel/imobiliaria/id"'));
  assert.ok(markup.includes('aria-haspopup="dialog"'));
  assert.ok(markup.includes("2.400"));
  assert.ok(markup.includes("Valor + condomínio"));
  assert.ok(!markup.includes("SEGREDO-123"));
});
