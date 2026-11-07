import { parseDecimalInput } from "./money-input";
import type { RentalTerms } from "./rentals";

export function rentalTermsInput(
  values: Record<string, string>,
  waiveFirst: boolean,
  fixedProrate: boolean,
): RentalTerms {
  const text = (key: string) => (values[key] || "").trim();
  if (!["property_id", "landlord_id", "tenant_id"].every((key) => text(key)))
    throw new Error("Selecione imóvel, locador e locatário.");
  if (text("landlord_id") === text("tenant_id"))
    throw new Error("Locador e locatário devem ser pessoas diferentes.");
  for (const key of ["start_date", "end_date"]) {
    const value = text(key);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value < "1900-01-01" ||
      value > "2199-12-31" ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value
    )
      throw new Error("Informe uma data válida de início e término.");
  }
  if (text("end_date") < text("start_date"))
    throw new Error("A data de término deve ser igual ou posterior ao início.");
  const mode = text("admin_fee_type");
  if (mode !== "fixed" && mode !== "percentage")
    throw new Error("Selecione o tipo de administração.");
  const rent = parseDecimalInput(text("rent"));
  if (rent <= 0) throw new Error("O aluguel deve ser maior que zero.");
  const due = Number(text("due_day")),
    offset = Number(text("due_month_offset"));
  if (
    !text("due_day") ||
    !Number.isInteger(due) ||
    due < 1 ||
    due > 31 ||
    !text("due_month_offset") ||
    ![0, 1].includes(offset)
  )
    throw new Error("Selecione dia e mês de vencimento válidos.");
  const proration = text("proration");
  if (proration !== "actual_days" && proration !== "full_month")
    throw new Error("Selecione a regra de mês parcial.");
  if (text("code").length > 60 || text("notes").length > 4000)
    throw new Error("Código ou observações excedem o limite permitido.");
  return {
    code: text("code"),
    property_id: text("property_id"),
    landlord_id: text("landlord_id"),
    tenant_id: text("tenant_id"),
    start_date: text("start_date"),
    end_date: text("end_date"),
    rent,
    admin_fee_type: mode,
    admin_rate: mode === "percentage" ? parseDecimalInput(text("admin_rate"), 100) : 0,
    admin_fixed_amount: mode === "fixed" ? parseDecimalInput(text("admin_fixed_amount")) : 0,
    admin_fixed_prorate: mode === "fixed" && fixedProrate,
    letting_rate: parseDecimalInput(text("letting_rate") || "0", 100),
    waive_first_admin: waiveFirst,
    due_day: due,
    due_month_offset: offset,
    proration,
    notes: text("notes") || null,
  };
}
