export type RentalRevision = {
  id: string;
  company_id: string;
  contract_id: string;
  revision: number;
  request_id: string;
  kind: "adjustment" | "amendment" | "renewal";
  effective_month: string;
  rent: number;
  admin_rate: number;
  admin_fee_type?: "percentage" | "fixed";
  admin_fixed_amount?: number;
  admin_fixed_prorate?: boolean;
  due_day: number;
  due_month_offset: number;
  previous_terms: {
    rent: number;
    admin_rate: number;
    admin_fee_type?: "percentage" | "fixed";
    admin_fixed_amount?: number;
    admin_fixed_prorate?: boolean;
    due_day: number;
    due_month_offset: number;
    end_date: string;
  };
  new_end_date: string | null;
  reason: string;
  created_by: string;
  author_name: string;
  created_at: string;
};
export const REVISION_KINDS = {
  adjustment: "Reajuste de aluguel",
  amendment: "Aditivo financeiro",
  renewal: "Renovação de vigência",
};
/** Integer cents and basis points keep percentage previews identical to decimal SQL rounding. */
export function adjustedRent(rent: number, percentage: string) {
  const normalized = percentage.trim().replace(",", ".");
  if (!/^-?\d{1,6}(\.\d{1,2})?$/.test(normalized) || !Number.isFinite(rent) || rent <= 0)
    throw Error("Informe um percentual válido, com até duas casas decimais");
  const negative = normalized.startsWith("-");
  const [whole, fraction = ""] = normalized.replace("-", "").split(".");
  const points = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  const multiplier = 10000n + (negative ? -points : points);
  if (multiplier <= 0n) throw Error("O aluguel deve permanecer maior que zero");
  const cents = (BigInt(Math.round(rent * 100)) * multiplier + 5000n) / 10000n;
  if (cents <= 0n || cents > 99999999999n) throw Error("Aluguel fora do intervalo permitido");
  return Number(cents) / 100;
}
