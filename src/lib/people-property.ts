export const PERSON_ROLES = {
  proprietario: "Proprietário",
  locador: "Locador",
  locatario: "Locatário",
  fiador: "Fiador",
  beneficiario: "Beneficiário",
  representante: "Representante",
} as const;
export type PersonRole = keyof typeof PERSON_ROLES;
export type Person = {
  id: string;
  company_id: string;
  kind: "pf" | "pj";
  name: string;
  document: string | null;
  roles: PersonRole[];
  email: string | null;
  email_2?: string | null;
  email_3?: string | null;
  email_4?: string | null;
  phone: string | null;
  rg: string | null;
  birth_date: string | null;
  nationality: string | null;
  marital_status: string | null;
  profession: string | null;
  representative: string | null;
  notes: string | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
};
export type PropertyInternal = {
  property_id: string;
  company_id: string;
  owner_person_id: string | null;
  iptu_registration: string | null;
  electricity_provider: string | null;
  electricity_account: string | null;
  water_provider: string | null;
  water_account: string | null;
  condo_administrator: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};
export const normalizeDocument = (value: string) => value.toUpperCase().replace(/[. /-]/g, "");
const optional = (value: string | undefined) => value?.trim() || null;

export function personPayload(values: Record<string, string>, roles: string[]) {
  const name = values.name?.trim();
  if (!name || name.length < 2 || name.length > 160)
    throw new Error("Informe um nome de 2 a 160 caracteres.");
  if (!["pf", "pj"].includes(values.kind)) throw new Error("Selecione pessoa física ou jurídica.");
  if (!roles.length || roles.some((r) => !Object.hasOwn(PERSON_ROLES, r)))
    throw new Error("Selecione pelo menos um papel válido.");
  const document = normalizeDocument(values.document || "") || null;
  if (document && !(values.kind === "pf" ? /^\d{11}$/ : /^[A-Z0-9]{12}\d{2}$/).test(document)) {
    throw new Error(
      values.kind === "pf"
        ? "CPF deve conter 11 dígitos."
        : "CNPJ deve conter 14 caracteres, com dois dígitos finais.",
    );
  }
  const birth = values.kind === "pf" ? optional(values.birth_date) : null;
  if (birth) {
    const date = new Date(birth + "T12:00:00Z");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(birth) ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== birth ||
      birth > new Date().toISOString().slice(0, 10)
    )
      throw new Error("Informe uma data de nascimento válida.");
  }
  return {
    kind: values.kind as Person["kind"],
    name,
    document,
    roles: [...new Set(roles)] as PersonRole[],
    email: optional(values.email)?.toLowerCase() || null,
    email_2: optional(values.email_2)?.toLowerCase() ?? null,
    email_3: optional(values.email_3)?.toLowerCase() ?? null,
    email_4: optional(values.email_4)?.toLowerCase() ?? null,
    phone: optional(values.phone),
    rg: values.kind === "pf" ? optional(values.rg) : null,
    birth_date: birth,
    nationality: values.kind === "pf" ? optional(values.nationality) : null,
    marital_status: values.kind === "pf" ? optional(values.marital_status) : null,
    profession: values.kind === "pf" ? optional(values.profession) : null,
    representative: values.kind === "pj" ? optional(values.representative) : null,
    notes: optional(values.notes),
  };
}

export function propertyPayload(
  values: Record<string, string>,
  previous: { address?: unknown; photos?: string[] | null } = {},
) {
  const price = Number(values.price);
  if (!values.price?.trim() || !Number.isFinite(price) || price < 0)
    throw new Error("Preço deve ser um valor positivo ou zero.");
  const address: Record<string, unknown> =
    previous.address && typeof previous.address === "object" && !Array.isArray(previous.address)
      ? { ...previous.address }
      : {};
  for (const key of [
    "street",
    "number",
    "complement",
    "condominium",
    "city",
    "neighborhood",
    "state",
    "zip_code",
  ]) {
    if (key in values) address[key] = values[key].trim();
  }
  const result: Record<string, unknown> = {
    title: values.title?.trim(),
    price,
    address,
    photos: previous.photos || [],
  };
  for (const key of [
    "type",
    "transaction",
    "status",
    "description",
    "city",
    "neighborhood",
    "state",
    "zip_code",
    "code",
  ]) {
    if (key in values) result[key] = values[key].trim();
  }
  for (const key of [
    "bedrooms",
    "suites",
    "bathrooms",
    "parking",
    "area_useful",
    "area_total",
    "iptu",
    "condo_fee",
  ]) {
    if (!(key in values)) continue;
    const value = values[key] === "" ? null : Number(values[key]);
    if (value !== null && (!Number.isFinite(value) || value < 0))
      throw new Error("Áreas, valores e quantidades não podem ser negativos.");
    const count = ["bedrooms", "suites", "bathrooms", "parking"].includes(key);
    if (count && value !== null && !Number.isInteger(value))
      throw new Error("Quartos, suítes, banheiros e vagas precisam ser números inteiros.");
    result[key] = count ? value || 0 : value;
  }
  return result;
}

export function registryError(error: { code?: string; message?: string }) {
  if (error.code === "23505" && /código|property.*code|code.*key/i.test(error.message || ""))
    return "Este código já está cadastrado nesta imobiliária. Gere outro código ou informe um diferente.";
  if (error.code === "23505")
    return "Este CPF/CNPJ já está cadastrado nesta imobiliária. Verifique também as pessoas arquivadas.";
  if (["42P01", "PGRST205", "PGRST202"].includes(error.code || ""))
    return "Este módulo precisa da atualização do banco de dados. Contate o administrador.";
  return error.message || "Não foi possível concluir. Tente novamente.";
}
