import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  type ImportEntity,
  type ParsedImport,
  IMPORT_COLUMNS,
  parseImportCsv,
  mapImportRows,
  defaultImportMapping,
} from "@/lib/registry-import";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";

type Report = {
  ready: boolean;
  created: number;
  skipped: number;
  failed: number;
  rows: { row: number; legacy_id: string; status: string; message: string }[];
};
type ImportBatch = { id: string; status: "preview" | "committed"; report: Report };
const labels = { people: "Pessoas", properties: "Imóveis", contracts: "Contratos" };
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const cell = (value: unknown) =>
  '"' +
  String(value ?? "")
    .replace(/^[=+\-@\t\r]/, "'$&")
    .replace(/"/g, '""') +
  '"';
export function RegistryImport({
  companyId,
  initialEntity = "contracts",
}: {
  companyId: string;
  initialEntity?: ImportEntity;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [entity, setEntity] = useState<ImportEntity>(initialEntity);
  const [source, setSource] = useState("sistema-anterior");
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [batch, setBatch] = useState<ImportBatch | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [pendingRequest, setPendingRequest] = useState<Json | null>(null);
  const [fileError, setFileError] = useState("");
  const preview = useMutation({
    mutationFn: async (input: Json) => {
      const { data, error } = await supabase.rpc("zimob_registry_import", { input });
      if (error) throw error;
      return data as unknown as ImportBatch;
    },
    onSuccess: (data) => {
      setBatch(data);
      setConfirmed(false);
      setPendingRequest(null);
    },
    onError: (error) => toast.error(error.message),
  });
  const commit = useMutation({
    mutationFn: async () => {
      if (!batch) throw Error("Gere uma prévia antes de importar");
      const { data, error } = await supabase.rpc("zimob_registry_import", {
        input: { action: "commit", batch_id: batch.id },
      });
      if (error) throw error;
      return data as unknown as ImportBatch;
    },
    onSuccess: (data) => {
      setBatch(data);
      setConfirmed(false);
      if (data.status === "committed") {
        toast.success("Lote importado");
        void qc.invalidateQueries({ predicate: (query) => query.queryKey.includes(companyId) });
      } else toast.error("Os dados mudaram ou há rejeições. Nenhum cadastro do lote foi gravado.");
    },
    onError: (error) => toast.error(error.message),
  });
  const busy = preview.isPending || commit.isPending;
  const reset = () => {
    setBatch(null);
    setConfirmed(false);
    setPendingRequest(null);
    setFileError("");
    preview.reset();
    commit.reset();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) setOpen(value);
      }}
    >
      <Button variant="outline" onClick={() => setOpen(true)}>
        Importar cadastros
      </Button>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"
        onInteractOutside={(e) => {
          if (busy) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Importação assistida</DialogTitle>
          <DialogDescription>
            Carregue um CSV, confira os campos e gere a prévia antes de confirmar. Até 100 registros
            por lote e 2 MB por arquivo.
          </DialogDescription>
        </DialogHeader>
        <p className="rounded-lg border bg-primary/5 p-3 text-sm">
          Importe nesta ordem: pessoas → imóveis → contratos. Imóveis ficam inativos; contratos
          entram em rascunho. Saldos anteriores, boletos, pagamentos, encargos, anexos e liberações
          de portal precisam de conferência própria e não entram neste arquivo.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="import-entity">O que importar</Label>
            <select
              id="import-entity"
              disabled={busy}
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={entity}
              onChange={(e) => {
                setEntity(e.target.value as ImportEntity);
                setParsed(null);
                setMapping({});
                reset();
              }}
            >
              {Object.entries(labels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="import-source">Identificação do sistema de origem</Label>
            <Input
              id="import-source"
              value={source}
              minLength={2}
              maxLength={80}
              disabled={busy}
              onChange={(e) => {
                setSource(e.target.value);
                reset();
              }}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Use sempre a mesma origem para reconhecer arquivos já importados.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            download(
              `modelo-${entity}.csv`,
              IMPORT_COLUMNS[entity].map((c) => c.header).join(";") + "\r\n",
            )
          }
        >
          Baixar cabeçalho do modelo CSV
        </Button>
        <p className="text-xs text-muted-foreground">
          Valores monetários: 1234,56 ou 1234.56. Papéis:
          proprietario|locador|locatario|fiador|beneficiario|representante. Datas: AAAA-MM-DD.
          Proporcionalidade: actual_days (dias reais) ou full_month (mês integral). Identifique
          participantes por CPF/CNPJ e imóveis por código cadastrado.
        </p>
        <div>
          <Label htmlFor="import-file">Arquivo CSV</Label>
          <Input
            id="import-file"
            key={entity}
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={async (e) => {
              reset();
              setParsed(null);
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 2_000_000) throw Error("Limite de 2 MB por arquivo");
                const result = parseImportCsv(await file.text());
                setParsed(result);
                setMapping(defaultImportMapping(entity, result.headers));
              } catch (error) {
                setFileError(error instanceof Error ? error.message : "Arquivo inválido");
              }
            }}
          />
        </div>
        {fileError && (
          <p role="alert" className="text-sm text-destructive">
            {fileError}
          </p>
        )}
        {parsed && !batch && (
          <div className="space-y-3">
            <p className="text-sm">
              {parsed.rows.length} registros carregados. Associe cada campo à coluna correspondente.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {IMPORT_COLUMNS[entity].map((c) => (
                <div key={c.key}>
                  <Label htmlFor={"import-map-" + c.key}>
                    {c.label}
                    {c.required ? " *" : ""}
                  </Label>
                  <select
                    id={"import-map-" + c.key}
                    disabled={busy}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={mapping[c.key] ?? -1}
                    onChange={(e) => {
                      setMapping({ ...mapping, [c.key]: Number(e.target.value) });
                      setPendingRequest(null);
                    }}
                  >
                    <option value={-1}>Não importar esta coluna</option>
                    {parsed.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <Button
              disabled={busy || source.trim().length < 2}
              onClick={() => {
                try {
                  const rows = mapImportRows(entity, parsed, mapping);
                  const request = pendingRequest ?? {
                    action: "preview",
                    company_id: companyId,
                    entity,
                    source: source.trim(),
                    request_id: crypto.randomUUID(),
                    rows: rows as unknown as Json,
                  };
                  setPendingRequest(request);
                  preview.mutate(request);
                } catch (error) {
                  setFileError(error instanceof Error ? error.message : "Confira o mapeamento");
                }
              }}
            >
              {preview.isPending ? "Validando no banco…" : "Gerar prévia sem importar"}
            </Button>
          </div>
        )}
        {preview.isError && (
          <p role="alert" className="text-sm text-destructive">
            {preview.error.message}. Você pode tentar gerar a prévia novamente.
          </p>
        )}
        {batch && (
          <section className="space-y-3">
            <h3 className="font-semibold">
              {batch.status === "committed" ? "Importação concluída" : "Resultado da conferência"}
            </h3>
            <p className="text-sm">
              {batch.report.created} {batch.status === "committed" ? "criados" : "a criar"} ·{" "}
              {batch.report.skipped} já importados · {batch.report.failed} rejeitados
            </p>
            <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border p-3">
              {batch.report.rows.map((r, i) => (
                <p key={i} className={`text-sm ${r.status === "error" ? "text-destructive" : ""}`}>
                  Registro {r.row} · {r.legacy_id || "Sem código"}: {r.message}
                </p>
              ))}
            </div>
            <Button
              variant="outline"
              onClick={() =>
                download(
                  `relatorio-importacao-${batch.id}.csv`,
                  [
                    ["registro", "codigo_origem", "situacao", "mensagem"],
                    ...batch.report.rows.map((r) => [r.row, r.legacy_id, r.status, r.message]),
                  ]
                    .map((row) => row.map(cell).join(";"))
                    .join("\r\n"),
                )
              }
            >
              Baixar relatório CSV
            </Button>
            {batch.status !== "committed" && (
              <>
                <p className="text-sm">
                  {batch.report.ready
                    ? "Prévia válida. A confirmação verifica novamente os dados e grava o lote inteiro."
                    : "Há rejeições. Corrija o arquivo e gere outra prévia; nenhum cadastro do lote foi importado."}
                </p>
                {batch.report.ready && (
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      disabled={busy}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    <span>
                      Conferi o mapeamento, a origem, os registros e as limitações. Autorizo criar
                      os cadastros deste lote.
                    </span>
                  </label>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" disabled={busy} onClick={reset}>
                    Revisar arquivo e mapeamento
                  </Button>
                  <Button
                    disabled={busy || !batch.report.ready || !confirmed}
                    onClick={() => commit.mutate()}
                  >
                    {commit.isPending ? "Importando…" : "Confirmar importação do lote"}
                  </Button>
                </div>
              </>
            )}
            {commit.isError && (
              <p role="alert" className="text-sm text-destructive">
                {commit.error.message}. Se houve falha de conexão, repita a confirmação deste lote
                para consultar o resultado sem duplicar cadastros.
              </p>
            )}
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}
