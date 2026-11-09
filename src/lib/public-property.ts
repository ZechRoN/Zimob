export function propertySpecs(property: Record<string, unknown>) {
  const positive = (value: unknown) => {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
  };
  const useful = positive(property.area_useful);
  return [
    { key: "bedrooms", label: "Quartos", value: positive(property.bedrooms), unit: "" },
    { key: "bathrooms", label: "Banheiros", value: positive(property.bathrooms), unit: "" },
    {
      key: "area",
      label: useful === null ? "Área total" : "Área útil",
      value: useful ?? positive(property.area_total),
      unit: "m²",
    },
    { key: "parking", label: "Vagas", value: positive(property.parking), unit: "" },
  ];
}
