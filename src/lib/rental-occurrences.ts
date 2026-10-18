export const OCCURRENCE_STATUS = {
  open: "Aberta",
  analysis: "Em análise",
  waiting_owner: "Aguardando proprietário",
  waiting_quote: "Aguardando orçamento",
  approved: "Orçamento aprovado",
  scheduled: "Agendada",
  working: "Em execução",
  completed: "Concluída",
} as const;
export const OCCURRENCE_PRIORITY = {
  low: "Baixa",
  normal: "Normal",
  high: "Alta",
  urgent: "Urgente",
} as const;
export const OCCURRENCE_CATEGORY = {
  hydraulic: "Hidráulica",
  electrical: "Elétrica",
  structural: "Estrutural",
  other: "Outros",
} as const;
export const OCCURRENCE_PARTY = {
  tenant: "Inquilino",
  landlord: "Proprietário",
  agency: "Imobiliária",
} as const;
export const OCCURRENCE_AUDIENCE = {
  internal: "Interna",
  landlord: "Proprietário",
  tenant: "Inquilino",
} as const;
export type RentalOccurrence = {
  id: string;
  company_id: string;
  contract_id: string;
  title: string;
  description: string;
  category: keyof typeof OCCURRENCE_CATEGORY;
  priority: keyof typeof OCCURRENCE_PRIORITY;
  requester: keyof typeof OCCURRENCE_PARTY;
  status: keyof typeof OCCURRENCE_STATUS;
  responsible: string;
  due_date: string | null;
  executor: string | null;
  cost_party: keyof typeof OCCURRENCE_PARTY | null;
  estimated_cost: number | null;
  approved_by: string | null;
  approved_name: string | null;
  approved_at: string | null;
  completed_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};
export type RentalOccurrenceEvent = {
  id: string;
  company_id: string;
  occurrence_id: string;
  kind: "created" | "updated" | "message";
  body: string;
  audience: keyof typeof OCCURRENCE_AUDIENCE;
  changes: { before?: RentalOccurrence; after?: RentalOccurrence };
  actor_id: string;
  actor_name: string;
  created_at: string;
};
export function occurrenceOverdue(row: RentalOccurrence, today: string) {
  return row.status !== "completed" && !!row.due_date && row.due_date < today;
}
