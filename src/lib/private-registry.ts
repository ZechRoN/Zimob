export type BankAccount = {
  id: string;
  company_id: string;
  person_id: string;
  bank: string;
  agency: string;
  account: string;
  account_type: "corrente" | "poupanca" | "pagamento";
  holder_name: string;
  holder_document: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
};
export type RentalDocument = {
  id: string;
  company_id: string;
  person_id: string | null;
  property_id: string | null;
  occurrence_id: string | null;
  contract_id: string | null;
  title: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  object_path: string;
  status: "pending" | "ready";
  archived: boolean;
  created_at: string;
  updated_at: string;
};
export const DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export function validateDocument(file: Pick<File, "size" | "type" | "name">) {
  if (!DOCUMENT_TYPES.includes(file.type)) throw new Error("Escolha um PDF, JPEG, PNG ou WebP.");
  if (file.size < 1 || file.size > 10 * 1024 * 1024)
    throw new Error("O arquivo deve ter conteúdo e no máximo 10 MB.");
  if (file.name.length > 240) throw new Error("Reduza o nome do arquivo para até 240 caracteres.");
}
