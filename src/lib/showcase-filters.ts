export const defaultShowcaseFilters = {
  transaction: "todos",
  neighborhood: "todos",
  city: "todos",
  search: "",
  code: "",
  bedrooms: "",
  bathrooms: "",
  parking: "",
  priceMin: "",
  priceMax: "",
  condoMin: "",
  condoMax: "",
  priceMode: "withoutCondo" as "withoutCondo" | "withCondo",
};
export type ShowcaseFilters = typeof defaultShowcaseFilters;
type Property = Record<string, any>;
const normalize = (value: unknown) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const amount = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};
export function showcasePrice(property: Property, mode: ShowcaseFilters["priceMode"]) {
  const price = amount(property.price);
  if (price === null) return null;
  if (mode === "withoutCondo") return price;
  const condo = amount(property.condo_fee);
  return condo === null ? null : price + condo;
}
function inRange(value: number | null, min: string, max: string) {
  if (!min && !max) return true;
  if (value === null) return false;
  return (!min || value >= Number(min)) && (!max || value <= Number(max));
}
export function filterShowcaseProperties<T extends Property>(
  properties: T[],
  filters: ShowcaseFilters,
): T[] {
  return properties.filter((property) => {
    for (const key of ["transaction", "neighborhood", "city"] as const) {
      if (filters[key] !== "todos" && property[key] !== filters[key]) return false;
    }
    if (filters.code.trim() && !normalize(property.code).includes(normalize(filters.code)))
      return false;
    if (
      filters.search.trim() &&
      !normalize(
        `${property.title ?? ""} ${property.code ?? ""} ${property.neighborhood ?? ""} ${property.city ?? ""}`,
      ).includes(normalize(filters.search))
    )
      return false;
    for (const key of ["bedrooms", "bathrooms", "parking"] as const) {
      if (
        filters[key] !== "" &&
        (amount(property[key]) === null || Number(property[key]) < Number(filters[key]))
      )
        return false;
    }
    return (
      inRange(showcasePrice(property, filters.priceMode), filters.priceMin, filters.priceMax) &&
      inRange(amount(property.condo_fee), filters.condoMin, filters.condoMax)
    );
  });
}
