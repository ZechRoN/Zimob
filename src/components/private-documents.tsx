import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { type RentalDocument, validateDocument } from "@/lib/private-registry";
import { registryError } from "@/lib/people-property";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PrivateDocuments({
  companyId,
  subject,
  disabled = false,
  onBusyChange,
}: {
  companyId: string;
  subject: { person_id: string } | { property_id: string } | { occurrence_id: string } | { contract_id: string };
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const subjectColumn = "person_id" in subject ? "person_id" : "property_id" in subject ? "property_id" : "contract_id" in subject ? "contract_id" : "occurrence_id";
  const subjectId = "person_id" in subject ? subject.person_id : "property_id" in subject ? subject.property_id : "contract_id" in subject ? subject.contract_id : subject.occurrence_id;
  const key = ["private-documents", companyId, subjectColumn, subjectId];
  const qc = useQueryClient();
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState<RentalDocument | null>(null);
  const [confirm, setConfirm] = useState<RentalDocument | null>(null);
  const [formKey, setFormKey] = useState(0);
  const q = useQuery({
    queryKey: [...key, showArchived, page],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("rental_document")
        .select("*", { count: "exact" })
        .eq("company_id", companyId)
        .eq(subjectColumn, subjectId)
        .eq("archived", showArchived)
        .order("created_at", { ascending: false })
        .order("id")
        .range(page * 10, page * 10 + 9);
      if (error) throw error;
      if (count == null) throw new Error("Não foi possível conferir o total de documentos. Tente novamente.");
      return { rows: data, count };
    },
  });
  useEffect(() => {
    if (q.data) setPage((value) => Math.min(value, Math.max(0, Math.ceil(q.data.count / 10) - 1)));
  }, [q.data]);
  const finalize = async (row: RentalDocument) => {
    const { error } = await supabase
      .from("rental_document")
      .update({ status: "ready" })
      .eq("company_id", companyId)
      .eq("id", row.id)
      .select("id")
      .single();
    if (error) throw error;
  };
  const upload = useMutation({
    mutationFn: async ({
      file,
      title,
      existing,
    }: {
      file: File;
      title: string;
      existing: RentalDocument | null;
    }) => {
      validateDocument(file);
      if (
        existing &&
        (file.name !== existing.file_name ||
          file.type !== existing.mime_type ||
          file.size !== existing.file_size)
      ) {
        throw new Error("Selecione o mesmo arquivo do envio pendente ou faça um novo envio.");
      }
      if (title.trim().length < 2)
        throw new Error("Informe um título com pelo menos dois caracteres.");
      let row = existing;
      if (!row) {
        const { data, error } = await supabase
          .from("rental_document")
          .insert({
            company_id: companyId,
            ...subject,
            title: title.trim(),
            file_name: file.name,
            file_size: file.size,
            mime_type: file.type,
          })
          .select("*")
          .single();
        if (error) throw error;
        row = data;
      }
      // Retain the pending record on network failure, enabling explicit recovery.
      const { error } = await supabase.storage
        .from("rental-documents")
        .upload(row.object_path, file, { upsert: false, contentType: file.type });
      if (error)
        throw new Error(
          "Não foi possível concluir o envio. Na lista de pendentes, tente confirmar o recebimento ou reenviar o arquivo.",
        );
      await finalize(row);
    },
    onSuccess: () => {
      setRetry(null);
      setFormKey((k) => k + 1);
      toast.success("Documento enviado com acesso privado");
    },
    onError: (e) => toast.error(registryError(e)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["repair-proofs", companyId, subjectId] });
    },
  });
  const action = useMutation({
    mutationFn: async ({
      row,
      kind,
    }: {
      row: RentalDocument;
      kind: "download" | "finalize" | "archive";
    }) => {
      if (kind === "finalize") return finalize(row);
      if (kind === "archive") {
        const { error } = await supabase
          .from("rental_document")
          .update({ archived: !row.archived })
          .eq("id", row.id)
          .eq("company_id", companyId)
          .select("id")
          .single();
        if (error) throw error;
        return;
      }
      const { data, error } = await supabase.storage
        .from("rental-documents")
        .download(row.object_path);
      if (error) throw error;
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = row.file_name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
    onSuccess: (_, args) => {
      if (args.kind !== "download") {
        qc.invalidateQueries({ queryKey: key });
        qc.invalidateQueries({ queryKey: ["repair-proofs", companyId, subjectId] });
        setConfirm(null);
        setPage(0);
      }
      if (args.kind === "finalize") {
        setRetry(null);
        setFormKey((k) => k + 1);
        toast.success("Recebimento confirmado");
      }
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const busy = upload.isPending || action.isPending;
  const controlsBusy = busy || disabled;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  return (
    <section className="space-y-4">
      <p className="text-sm text-muted-foreground">
        PDF, JPEG, PNG ou WebP, até 10 MB. Acesso apenas à administração e ao financeiro. Cada envio
        preserva os documentos anteriores.
      </p>
      {!disabled && (
        <form
          key={formKey + (retry?.id || "")}
          className="space-y-3 rounded-lg border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const file = data.get("file");
            if (file instanceof File)
              upload.mutate({ file, title: String(data.get("title") || ""), existing: retry });
          }}
        >
          <fieldset disabled={controlsBusy} className="space-y-3">
            {retry && <p className="text-sm">Reenviar: {retry.file_name}</p>}
            <div>
              <Label htmlFor="document-title">Título do documento</Label>
              <Input
                id="document-title"
                name="title"
                required
                minLength={2}
                maxLength={160}
                defaultValue={retry?.title || ""}
                readOnly={!!retry}
                placeholder="Ex.: Contrato assinado, RG, vistoria"
              />
            </div>
            <div>
              <Label htmlFor="document-file">Arquivo privado</Label>
              <Input
                id="document-file"
                name="file"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                required
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit">
                {upload.isPending ? "Enviando…" : retry ? "Reenviar arquivo" : "Enviar documento"}
              </Button>
              {retry && (
                <Button type="button" variant="outline" onClick={() => setRetry(null)}>
                  Cancelar reenvio
                </Button>
              )}
            </div>
          </fieldset>
        </form>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={showArchived}
          disabled={controlsBusy}
          onChange={(e) => {
            setShowArchived(e.target.checked);
            setPage(0);
          }}
        />
        Mostrar arquivados
      </label>
      {confirm && (
        <div role="alert" className="space-y-2 rounded-lg border p-3">
          <p>
            {confirm.archived ? "Restaurar" : "Arquivar"} “{confirm.title}”? O arquivo será
            preservado.
          </p>
          <div className="flex gap-2">
            <Button
              disabled={controlsBusy}
              onClick={() => action.mutate({ row: confirm, kind: "archive" })}
            >
              Confirmar
            </Button>
            <Button variant="outline" disabled={controlsBusy} onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {q.isPending ? (
        <p>Carregando documentos…</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{registryError(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm">{q.data.count} documento(s) {showArchived ? "arquivado(s)" : "não arquivado(s)"}. Inclui envios pendentes de confirmação.</p>
          {!q.data.rows.length && (
            <p className="text-sm text-muted-foreground">
              Nenhum documento {showArchived ? "arquivado" : "cadastrado"}.
            </p>
          )}
          {q.data.rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-lg border p-3 break-words">
              <h3 className="font-medium">{row.title}</h3>
              <p className="text-xs text-muted-foreground">
                {row.file_name} · {Math.ceil(row.file_size / 1024)} KB ·{" "}
                {new Date(row.created_at).toLocaleString("pt-BR")}
              </p>
              <p className="text-sm">
                {row.status === "ready" ? "Envio concluído" : "Envio pendente de confirmação"}
              </p>
              <div className="flex flex-wrap gap-2">
                {row.status === "ready" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={controlsBusy}
                    onClick={() => action.mutate({ row, kind: "download" })}
                  >
                    Baixar arquivo
                  </Button>
                ) : (
                  !row.archived && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={controlsBusy}
                        onClick={() => action.mutate({ row, kind: "finalize" })}
                      >
                        Confirmar recebimento
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || disabled}
                        onClick={() => setRetry(row)}
                      >
                        Selecionar para reenvio
                      </Button>
                    </>
                  )
                )}
                <Button size="sm" variant="ghost" disabled={controlsBusy} onClick={() => setConfirm(row)}>
                  {row.archived ? "Restaurar" : "Arquivar"}
                </Button>
              </div>
            </article>
          ))}
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" disabled={!page || controlsBusy} onClick={() => setPage(page - 1)}>
              Anterior
            </Button>
            <span className="text-sm">{page + 1}</span>
            <Button
              variant="outline"
              disabled={controlsBusy || (page + 1) * 10 >= q.data.count}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

