import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterShowcaseProperties,
  defaultShowcaseFilters,
  showcasePrice,
} from "../src/lib/showcase-filters";

const properties = [
  {
    id: "a",
    code: "AP-001",
    title: "Apartamento ensolarado",
    transaction: "aluguel",
    neighborhood: "Centro",
    city: "São Luís",
    bedrooms: 2,
    bathrooms: 2,
    parking: 1,
    price: 2000,
    condo_fee: 500,
  },
  {
    id: "b",
    code: "CA-002",
    title: "Casa",
    transaction: "venda",
    neighborhood: "Centro",
    city: "Fortaleza",
    bedrooms: 3,
    bathrooms: 1,
    parking: 2,
    price: 2500,
    condo_fee: 0,
  },
];

test("filtros combinam código, busca sem acentos, localização, cômodos, vagas e valores inclusivos", () => {
  assert.deepEqual(
    filterShowcaseProperties(properties, {
      ...defaultShowcaseFilters,
      code: "ap-001",
      search: "ensolarado",
      transaction: "aluguel",
      neighborhood: "Centro",
      city: "São Luís",
      bedrooms: "2",
      bathrooms: "2",
      parking: "1",
      priceMin: "2000",
      priceMax: "2000",
      condoMin: "500",
      condoMax: "500",
    }).map((p) => p.id),
    ["a"],
  );
  assert.equal(
    filterShowcaseProperties(properties, { ...defaultShowcaseFilters, search: "sao luis" }).length,
    1,
  );
  assert.equal(
    filterShowcaseProperties(properties, {
      ...defaultShowcaseFilters,
      city: "Fortaleza",
      bathrooms: "2",
    }).length,
    0,
  );
});

test("modo com condomínio soma a taxa ao valor comparado e preserva filtro independente da taxa", () => {
  assert.equal(showcasePrice(properties[0], "withCondo"), 2500);
  assert.equal(showcasePrice(properties[0], "withoutCondo"), 2000);
  assert.equal(
    filterShowcaseProperties(properties, {
      ...defaultShowcaseFilters,
      priceMode: "withCondo",
      priceMax: "2200",
    }).length,
    0,
  );
  assert.equal(
    filterShowcaseProperties(properties, { ...defaultShowcaseFilters, priceMax: "2200" }).length,
    1,
  );
  assert.deepEqual(
    filterShowcaseProperties(properties, { ...defaultShowcaseFilters, condoMax: "0" }).map(
      (p) => p.id,
    ),
    ["b"],
  );
});

test("valores ausentes não viram zero e critérios vazios deixam todos visíveis", () => {
  const unknown = { id: "c", price: null, condo_fee: null, bedrooms: null };
  assert.equal(filterShowcaseProperties([unknown], defaultShowcaseFilters).length, 1);
  assert.equal(
    filterShowcaseProperties([unknown], { ...defaultShowcaseFilters, priceMax: "100" }).length,
    0,
  );
  assert.equal(
    filterShowcaseProperties([unknown], { ...defaultShowcaseFilters, condoMax: "0" }).length,
    0,
  );
  assert.equal(
    filterShowcaseProperties([unknown], { ...defaultShowcaseFilters, bedrooms: "0" }).length,
    0,
  );
});
