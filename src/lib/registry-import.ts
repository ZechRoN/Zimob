import { personPayload, propertyPayload } from "./people-property";
export type ImportEntity = "people" | "properties" | "contracts";
type Column = { key: string; header: string; label: string; required?: boolean };
export const IMPORT_COLUMNS: Record<ImportEntity, Column[]> = {
  people: [
    ["legacy_id", "codigo_origem", "Código no sistema anterior", true],
    ["kind", "tipo", "Tipo (pf/pj)", true],
    ["name", "nome", "Nome", true],
    ["document", "documento", "CPF/CNPJ"],
    ["roles", "papeis", "Papéis separados por |", true],
    ["email", "email", "Email"],
    ["phone", "telefone", "Telefone"],
  ].map((c) => ({
    key: String(c[0]),
    header: String(c[1]),
    label: String(c[2]),
    required: !!c[3],
  })),
  properties: [
    ["legacy_id", "codigo_origem", "Código no sistema anterior", true],
    ["code", "codigo_imovel", "Código do imóvel"],
    ["title", "titulo", "Título", true],
    ["type", "tipo", "Tipo do imóvel", true],
    ["transaction", "finalidade", "Finalidade", true],
    ["price", "preco", "Preço", true],
    ["owner_document", "documento_proprietario", "CPF/CNPJ do proprietário"],
    ["city", "cidade", "Cidade"],
    ["neighborhood", "bairro", "Bairro"],
    ["state", "uf", "UF"],
    ["zip_code", "cep", "CEP"],
    ["street", "rua", "Rua"],
    ["number", "numero", "Número"],
    ["complement", "complemento", "Complemento"],
  ].map((c) => ({
    key: String(c[0]),
    header: String(c[1]),
    label: String(c[2]),
    required: !!c[3],
  })),
  contracts: [
    ["legacy_id", "codigo_origem", "Código no sistema anterior", true],
    ["code", "codigo_contrato", "Código do contrato"],
    ["property_code", "codigo_imovel", "Código do imóvel cadastrado", true],
    ["landlord_document", "documento_locador", "CPF/CNPJ do locador", true],
    ["tenant_document", "documento_locatario", "CPF/CNPJ do locatário", true],
    ["start_date", "inicio", "Início (AAAA-MM-DD)", true],
    ["end_date", "termino", "Término (AAAA-MM-DD)", true],
    ["rent", "aluguel", "Aluguel", true],
    ["admin_rate", "administracao", "Administração (%)", true],
    ["due_day", "dia_vencimento", "Dia de vencimento", true],
    ["due_month_offset", "mes_vencimento", "Mês de vencimento (0/1)", true],
    ["proration", "proporcionalidade", "Proporcionalidade", true],
  ].map((c) => ({
    key: String(c[0]),
    header: String(c[1]),
    label: String(c[2]),
    required: !!c[3],
  })),
};
export type ParsedImport = { headers: string[]; rows: string[][] };
export type ImportRow = { legacy_id: string; data: Record<string, unknown> };
export const normalizedHeader = (value: string) =>
  value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "_");
export function parseImportCsv(input: string): ParsedImport {
  if (input.length > 2_000_000) throw Error("Arquivo muito grande; limite de 2 MB");
  const text = input.replace(/^\uFEFF/, "");
  let quoted = false,
    semicolons = 0,
    commas = 0;
  for (const c of text.split(/\r?\n/, 1)[0]) {
    if (c === '"') quoted = !quoted;
    else if (!quoted) {
      if (c === ";") semicolons++;
      if (c === ",") commas++;
    }
  }
  const delimiter = semicolons >= commas ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    inside = false,
    closed = false;
  const pushCell = () => {
    row.push(cell);
    cell = "";
    closed = false;
  };
  const pushRow = () => {
    pushCell();
    if (row.some((c) => c.trim())) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inside) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inside = false;
          closed = true;
        }
      } else cell += c;
      continue;
    }
    if (c === delimiter) {
      pushCell();
      continue;
    }
    if (c === "\n" || c === "\r") {
      pushRow();
      if (c === "\r" && text[i + 1] === "\n") i++;
      continue;
    }
    if (c === '"') {
      if (cell.trim() || closed) throw Error("Posição de aspas inválida");
      cell = "";
      inside = true;
      continue;
    }
    if (closed) {
      if (!/\s/.test(c)) throw Error("Conteúdo após o fechamento das aspas");
      continue;
    }
    cell += c;
  }
  if (inside) throw Error("Arquivo com aspas não fechadas");
  if (cell || row.length || closed) pushRow();
  const headers = rows.shift()?.map((c) => c.trim()) ?? [];
  if (headers.length < 2 || !rows.length) throw Error("Inclua cabeçalho e pelo menos um registro");
  if (headers.some((h) => !h) || new Set(headers.map(normalizedHeader)).size !== headers.length)
    throw Error("Cabeçalho vazio ou repetido");
  if (rows.length > 100) throw Error("Importe até 100 registros por lote");
  if (rows.some((r) => r.length !== headers.length))
    throw Error("Há registros com quantidade diferente de colunas");
  return { headers, rows };
}
function numeric(value: string) {
  let raw = value.trim();
  if (raw.includes(",")) {
    if (!/^-?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{1,2}$/.test(raw))
      throw Error("Valor numérico inválido; use 1234,56 ou 1234.56");
    raw = raw.replace(/\./g, "").replace(",", ".");
  }
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(raw) || !Number.isFinite(Number(raw)))
    throw Error("Valor numérico inválido; use 1234,56 ou 1234.56");
  return Number(raw);
}
export function mapImportRows(
  entity: ImportEntity,
  parsed: ParsedImport,
  mapping: Record<string, number>,
): ImportRow[] {
  const columns = IMPORT_COLUMNS[entity];
  const index = (c: Column) => mapping[c.key] ?? mapping[c.header] ?? -1;
  for (const c of columns) if (c.required && index(c) < 0) throw Error(`Mapeie o campo ${c.label}`);
  const used = columns.map(index).filter((i) => i >= 0);
  if (new Set(used).size !== used.length) throw Error("Uma coluna não pode preencher dois campos");
  const seen = new Set<string>();
  return parsed.rows.map((row, n) => {
    try {
      const values: Record<string, string> = {};
      for (const c of columns) values[c.key] = index(c) < 0 ? "" : (row[index(c)] ?? "").trim();
      const legacy_id = values.legacy_id;
      if (!legacy_id || legacy_id.length > 120)
        throw Error("Código de origem obrigatório, com até 120 caracteres");
      if (seen.has(legacy_id)) throw Error("Código de origem repetido no lote");
      seen.add(legacy_id);
      if (entity === "people")
        return {
          legacy_id,
          data: personPayload(
            values,
            values.roles
              .split("|")
              .map((v) => v.trim())
              .filter(Boolean),
          ),
        };
      if (entity === "properties")
        return {
          legacy_id,
          data: {
            property: propertyPayload({
              ...values,
              price: String(numeric(values.price)),
              status: "inativo",
            }),
            owner_document: values.owner_document,
            code: values.code,
          },
        };
      const data: Record<string, unknown> = { ...values };
      delete data.legacy_id;
      for (const key of ["rent", "admin_rate", "due_day", "due_month_offset"])
        data[key] = numeric(values[key]);
      if (!["actual_days", "full_month"].includes(values.proration))
        throw Error("Proporcionalidade deve ser actual_days ou full_month");
      return { legacy_id, data };
    } catch (error) {
      throw Error(
        `Registro ${n + 1}: ${error instanceof Error ? error.message : "dados inválidos"}`,
      );
    }
  });
}
export function defaultImportMapping(entity: ImportEntity, headers: string[]) {
  return Object.fromEntries(
    IMPORT_COLUMNS[entity].map((c) => [
      c.key,
      headers.findIndex((h) => [c.key, c.header].includes(normalizedHeader(h))),
    ]),
  );
}
