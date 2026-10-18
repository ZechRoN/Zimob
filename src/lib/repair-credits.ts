import type { Json } from "@/integrations/supabase/types";

export type RepairCredit = {
  id: string;
  company_id: string;
  contract_id: string;
  occurrence_id: string;
  document_id: string;
  month: string;
  amount: number;
  debtor: "landlord" | "agency";
  reason: string;
  status: "active" | "cancelled";
  approval_snapshot: Json;
  created_by: string;
  created_at: string;
  cancelled_by: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};
