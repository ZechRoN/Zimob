export const GUARANTEE_KINDS = { none: 'Sem garantia informada', guarantor: 'Fiador', insurance: 'Seguro-fiança', deposit: 'Caução', other: 'Outra garantia' };
export type RentalGuarantee = {
  id: string; company_id: string; contract_id: string; revision: number;
  kind: keyof typeof GUARANTEE_KINDS; party_name: string | null; reference: string | null;
  expires_on: string | null; amount: number | null; notes: string; reason: string;
  created_by: string; created_at: string; request_payload: Record<string, unknown>;
};
export type RentalGuaranteeAlert = Pick<RentalGuarantee, 'id' | 'company_id' | 'contract_id' | 'revision' | 'kind' | 'party_name' | 'reference' | 'expires_on' | 'amount'> & {
  contract_code: string; property_title: string | null; landlord_name: string | null; tenant_name: string | null;
};
