export const rentalMoney = (amount: number) =>
  amount.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export type RentalContract = {
  id: string;
  company_id: string;
  code: string;
  property_id: string;
  landlord_id: string;
  tenant_id: string;
  start_date: string;
  end_date: string;
  termination_date: string | null;
  rent: number;
  admin_rate: number;
  admin_fee_type?: "percentage" | "fixed";
  admin_fixed_amount?: number;
  admin_fixed_prorate?: boolean;
  letting_rate?: number;
  waive_first_admin?: boolean;
  proration: "actual_days" | "full_month";
  due_day: number;
  due_month_offset: number;
  status: "draft" | "active" | "ended";
  notes: string | null;
  created_at: string;
  updated_at: string;
};
export type RentalTerms = Omit<
  RentalContract,
  "id" | "company_id" | "termination_date" | "status" | "created_at" | "updated_at"
>;
export type RentalParty = "tenant" | "landlord" | "agency";
export type RentalChargeException = {
  id: string;
  company_id: string;
  charge_id: string;
  month: string;
  action: "skip" | "replace";
  amount: number | null;
  reason: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
};
export const RENTAL_PARTIES: Record<RentalParty, string> = {
  tenant: "Locatário",
  landlord: "Locador",
  agency: "Imobiliária",
};
export const RENTAL_STATUS = { draft: "Rascunho", active: "Ativo", ended: "Encerrado" };
export type RentalReview = {
  contract: RentalContract;
  property: { id: string; title: string };
  landlord: { id: string; name: string };
  tenant: { id: string; name: string };
  preview: RentalPreview;
};
export type RentalClosing = {
  id: string;
  company_id: string;
  contract_id: string;
  month: string;
  revision: number;
  status: "closed" | "cancelled";
  snapshot: RentalReview;
  closed_by: string;
  closed_at: string;
  cancelled_by: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};
export type RentalCharge = {
  id: string;
  company_id: string;
  contract_id: string;
  title: string;
  amount: number;
  debtor: RentalParty;
  creditor: RentalParty;
  start_month: string;
  end_month: string;
  prorate: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
};
export type RentalPreview = {
  month: string;
  days: number;
  month_days: number;
  due_date: string;
  rent: number;
  admin_fee: number;
  tenant_total: number;
  owner_total: number;
  agency_total: number;
  lines: {
    title: string;
    amount: number;
    debtor: RentalParty;
    creditor: RentalParty;
    basis: string;
  }[];
};
export const rentalError = (e: { code?: string; message?: string }) =>
  e.code === "23514" && e.message?.includes("rental_contract_check2")
    ? "Locador e locatário devem ser pessoas diferentes. Selecione o cadastro correto em cada campo."
    : e.code === "23505"
      ? "Já existe um contrato com este código nesta imobiliária."
      : e.message || "Não foi possível concluir a operação.";

export const adminFeeLabel = (
  terms: Pick<
    RentalContract,
    "admin_rate" | "admin_fee_type" | "admin_fixed_amount" | "admin_fixed_prorate"
  >,
) =>
  terms.admin_fee_type === "fixed"
    ? `${rentalMoney(terms.admin_fixed_amount ?? 0)}/mês${terms.admin_fixed_prorate ? " (proporcional aos dias)" : ""}`
    : `${terms.admin_rate.toLocaleString("pt-BR")}% sobre o aluguel`;
