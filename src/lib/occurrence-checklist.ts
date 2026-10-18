export type OccurrenceTask = {
  id: string;
  company_id: string;
  occurrence_id: string;
  title: string;
  done: boolean;
  archived: boolean;
  version: number;
  created_by: string;
  created_at: string;
  updated_at: string;
  completed_by: string | null;
  completed_name: string | null;
  completed_at: string | null;
};
