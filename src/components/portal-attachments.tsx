import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { registryError } from "@/lib/people-property";
import { validateDocument } from "@/lib/private-registry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
type Attachment = {
  id: string;
  title: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  object_path: string;
  status: "pending" | "ready";
  archived: boolean;
  sender: "agency" | "landlord" | "tenant";
  created_at: string;
  can_manage: boolean;
  can_confirm: boolean;
  quote_linked?: boolean;
};
export function PortalAttachments({
  occurrenceId,
  disabled,
  onBusyChange,
  role = 'landlord',
}: {
  occurrenceId: string;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  role?: 'landlord'|'tenant';
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(0),
    [archived, setArchived] = useState(false),
    [file, setFile] = useState<File | null>(null),
    [title, setTitle] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [id, setId] = useState<string>(() => crypto.randomUUID()),
    [retry, setRetry] = useState<Attachment | null>(null),
    [formKey, setFormKey] = useState(0),
    [notice, setNotice] = useState("");
  const key = ["portal-attachments", user?.id, occurrenceId,role];
  const rpc=role==='tenant'?'zimob_tenant_attachment':'zimob_portal_attachment';
  const bucket=role==='tenant'?'rental-tenant-files':'rental-portal-files';
  const q = useQuery({
    queryKey: [...key, archived, page],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(rpc, {
        input: { occurrence_id: occurrenceId, page, include_archived: archived },
      });
      if (error) throw error;
      const result = data as unknown as { count: number; rows: Attachment[] };
      if (!result || !Number.isSafeInteger(result.count) || !Array.isArray(result.rows))
        throw new Error("Não foi possível conferir os anexos.");
      return result;
    },
  });
  const reset = () => {
    setRetry(null);
    setFile(null);
    setTitle("");
    setConfirmed(false);
    setId(crypto.randomUUID());
    setFormKey((k) => k + 1);
  };
  const finalize = async (attachmentId: string) => {
    const { error } = await supabase.rpc(rpc, {
      input: { occurrence_id: occurrenceId, id: attachmentId, action: "confirm" },
    });
    if (error) throw error;
  };
  const upload = useMutation({
    mutationFn: async () => {
      if (!file || !confirmed)
        throw new Error("Selecione o arquivo e confirme o compartilhamento.");
      validateDocument(file);
      if (
        retry &&
        (file.name !== retry.file_name ||
          file.type !== retry.mime_type ||
          file.size !== retry.file_size)
      )
        throw new Error("Selecione o mesmo arquivo do envio pendente.");
      const { data, error } = await supabase.rpc(rpc, {
        input: {
          action: "prepare",
          occurrence_id: occurrenceId,
          id,
          title: title.trim(),
          file_name: file.name,
          mime_type: file.type,
          file_size: file.size,
        },
      });
      if (error) throw error;
      const row = data as { id: string; object_path: string; status: string };
      if (!row?.id || !row.object_path) throw new Error("Não foi possível preparar o envio.");
      if (row.status !== "ready") {
        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(row.object_path, file, { contentType: file.type, upsert: false });
        if (uploadError)
          throw new Error(
            "Envio não confirmado. Use Confirmar recebimento na lista de pendentes; se o arquivo não chegou, selecione Reenviar.",
          );
        await finalize(row.id);
      }
    },
    onSuccess: () => {
      reset();
      setNotice("Arquivo compartilhado na conversa.");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key });
    },
  });
  const action = useMutation({
    mutationFn: async ({
      row,
      kind,
    }: {
      row: Attachment;
      kind: "download" | "confirm" | "archive";
    }) => {
      if (kind === "confirm") return finalize(row.id);
      if (kind === "archive") {
        const { error } = await supabase.rpc(rpc, {
          input: {
            occurrence_id: occurrenceId,
            id: row.id,
            action: "archive",
            archived: !row.archived,
          },
        });
        if (error) throw error;
        return;
      }
      const { data, error } = await supabase.storage
        .from(bucket)
        .download(row.object_path);
      if (error) throw error;
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = row.file_name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    },
    onSuccess: () => setNotice("Ação concluída."),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const busy = upload.isPending || action.isPending;
  useEffect(() => {
    onBusyChange(busy);
    return () => onBusyChange(false);
  }, [busy, onBusyChange]);
  return (
    <section className="space-y-4 border-t pt-4">
      <h4 className="font-semibold">Fotos e comprovantes compartilhados</h4>
      <p className="text-sm text-muted-foreground">
        Envie fotos JPEG, PNG, WebP ou PDF de até 10 MB. Arquivos desta área ficam disponíveis na
        conversa. Documentos internos não são compartilhados automaticamente.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={busy || disabled || q.isFetching}
          onClick={() => q.refetch()}
        >
          Atualizar anexos
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={busy || disabled}
          onClick={() => {
            setArchived(!archived);
            setPage(0);
          }}
        >
          Mostrar {archived ? "ativos" : "arquivados"}
        </Button>
      </div>
      {q.isPending ? (
        <p>Carregando anexos…</p>
      ) : q.isError ? (
        <p role="alert">{registryError(q.error)}</p>
      ) : (
        <>
          <p className="text-sm">{q.data.count} arquivo(s)</p>
          {q.data.rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-lg border p-3 text-sm">
              <p className="font-medium break-words">{row.title}</p>
              <p className="break-words">
                {row.file_name} · {(row.file_size / 1024 / 1024).toFixed(2)} MB
              </p>
              <p>
                {row.sender === "agency" ? "Imobiliária" : "Proprietário"} ·{" "}
                {new Date(row.created_at).toLocaleString("pt-BR", {
                  timeZone: "America/Fortaleza",
                })}{" "}
                · {row.status === "ready" ? "Recebido" : "Envio pendente — ainda não compartilhado"}
              </p>
              {row.quote_linked && (
                <p className="text-sm text-muted-foreground">
                  Vinculado a um orçamento. Para arquivar, retire o vínculo na proposta enquanto ela
                  estiver pendente. Após a decisão, o arquivo fica preservado.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {row.status === "ready" && !row.archived && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || disabled}
                    onClick={() => action.mutate({ row, kind: "download" })}
                  >
                    Baixar arquivo
                  </Button>
                )}
                {row.status === "pending" && !row.archived && row.can_confirm && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy || disabled}
                      onClick={() => action.mutate({ row, kind: "confirm" })}
                    >
                      Confirmar recebimento
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy || disabled}
                      onClick={() => {
                        reset();
                        setRetry(row);
                        setId(row.id);
                        setTitle(row.title);
                      }}
                    >
                      Reenviar
                    </Button>
                  </>
                )}
                {row.can_manage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy || disabled}
                    onClick={() => action.mutate({ row, kind: "archive" })}
                  >
                    {row.archived ? "Restaurar compartilhamento" : "Arquivar"}
                  </Button>
                )}
              </div>
            </article>
          ))}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={!page || busy || disabled || q.isFetching}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </Button>
            <span>Página {page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * 10 >= q.data.count || busy || disabled || q.isFetching}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      )}
      {action.isError && <p role="alert">{registryError(action.error)}</p>}
      {notice && <p role="status">{notice}</p>}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setNotice("");
          upload.mutate();
        }}
      >
        <fieldset disabled={busy || disabled || q.isPending || q.isError} className="space-y-3">
          {retry && (
            <p>
              Reenvio pendente: {retry.file_name}.{" "}
              <Button type="button" variant="ghost" onClick={reset}>
                Cancelar reenvio
              </Button>
            </p>
          )}
          <Label htmlFor={"portal-file-title-" + occurrenceId}>Título do anexo</Label>
          <Input
            id={"portal-file-title-" + occurrenceId}
            required
            minLength={2}
            maxLength={160}
            value={title}
            readOnly={!!retry}
            onChange={(e) => {
              setTitle(e.target.value);
              setId(crypto.randomUUID());
              upload.reset();
            }}
          />
          <Label htmlFor={"portal-file-" + occurrenceId}>Arquivo</Label>
          <Input
            key={formKey}
            id={"portal-file-" + occurrenceId}
            type="file"
            required
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              if (!retry) setId(crypto.randomUUID());
              upload.reset();
            }}
          />
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>
              Conferi o arquivo e quero compartilhá-lo com a imobiliária e os {role==='tenant'?'locatários':'proprietários'}{" "}
              liberados para este contrato.
            </span>
          </label>
          {upload.isError && <p role="alert">{registryError(upload.error)}</p>}
          <Button disabled={!file || !confirmed}>
            {busy ? "Enviando…" : "Compartilhar arquivo na conversa"}
          </Button>
        </fieldset>
      </form>
      <p className="text-xs text-muted-foreground">
        Arquivar bloqueia novos downloads, mas mantém o arquivo armazenado. Cópias já baixadas
        permanecem com quem as recebeu.
      </p>
    </section>
  );
}
