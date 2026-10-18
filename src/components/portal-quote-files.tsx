import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { registryError } from "@/lib/people-property";
import { Button } from "@/components/ui/button";

type QuoteFile = {
  id: string;
  title: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  object_path: string;
};
type FileList = {
  count: number;
  can_manage: boolean;
  can_bind: boolean;
  files_revision: string;
  rows: QuoteFile[];
};
export function PortalQuoteFiles({
  occurrenceId,
  quoteId,
  staff,
  disabled,
  onBusyChange,
  onSnapshot,
}: {
  occurrenceId: string;
  quoteId: string;
  staff: boolean;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onSnapshot: (revision: string | null) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [candidates, setCandidates] = useState(false);
  const [target, setTarget] = useState<{ row: QuoteFile; kind: "bind" | "unbind" } | null>(null);
  const [notice, setNotice] = useState("");
  const mode = staff ? "staff" : "owner";
  const q = useQuery({
    queryKey: ["portal-quote-files", user?.id, occurrenceId, quoteId, mode, candidates, page],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_portal_quote_files", {
        input: {
          occurrence_id: occurrenceId,
          quote_id: quoteId,
          mode,
          action: candidates ? "candidates" : "list",
          page,
        },
      });
      if (error) throw error;
      const result = data as unknown as FileList;
      if (
        !result ||
        !Number.isSafeInteger(result.count) ||
        !Array.isArray(result.rows) ||
        typeof result.files_revision !== "string"
      )
        throw new Error("Não foi possível conferir os comprovantes da proposta.");
      return result;
    },
  });
  useEffect(() => {
    onSnapshot(q.isPending || q.isError || candidates ? null : (q.data?.files_revision ?? null));
    return () => onSnapshot(null);
  }, [q.isPending, q.isError, q.data?.files_revision, candidates, onSnapshot]);
  const action = useMutation({
    mutationFn: async ({ row, kind }: { row: QuoteFile; kind: "download" | "bind" | "unbind" }) => {
      if (kind !== "download") {
        const { error } = await supabase.rpc("zimob_portal_quote_files", {
          input: {
            occurrence_id: occurrenceId,
            quote_id: quoteId,
            mode,
            attachment_id: row.id,
            action: kind,
            confirmed: true,
          },
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.storage
          .from("rental-portal-files")
          .download(row.object_path);
        if (error) throw error;
        const url = URL.createObjectURL(data);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = row.file_name;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    },
    onSuccess: (_data, input) => {
      setTarget(null);
      setNotice(
        input.kind === "download"
          ? "Arquivo recebido para download."
          : input.kind === "bind"
            ? "Comprovante vinculado a esta proposta."
            : "Vínculo retirado. O arquivo continua na conversa.",
      );
      if (input.kind !== "download") {
        setCandidates(false);
        setPage(0);
        qc.invalidateQueries({ queryKey: ["portal-quote-files"] });
        qc.invalidateQueries({ queryKey: ["portal-attachments"] });
        qc.invalidateQueries({ queryKey: ["portal-conversation"] });
        qc.invalidateQueries({ queryKey: ["portal-inbox"] });
        qc.invalidateQueries({ queryKey: ["portal-quotes"] });
      }
    },
  });
  useEffect(() => {
    onBusyChange(action.isPending);
    return () => onBusyChange(false);
  }, [action.isPending, onBusyChange]);
  const locked = disabled || action.isPending;
  return (
    <section className="rounded-lg border p-3 space-y-3">
      <h4 className="font-medium">
        {candidates ? "Selecionar comprovantes recebidos" : "Comprovantes desta proposta"}
      </h4>
      <p className="text-sm text-muted-foreground">
        Até dez fotos ou PDFs por orçamento. A equipe vincula arquivos já recebidos na área de
        anexos da conversa. Depois da decisão, os vínculos ficam preservados e esses arquivos não
        podem ser arquivados pelo portal.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={locked || q.isFetching}
          onClick={() => q.refetch()}
        >
          Atualizar comprovantes
        </Button>
        {staff && (candidates || q.data?.can_bind) && (
          <Button
            variant="outline"
            size="sm"
            disabled={locked}
            onClick={() => {
              setCandidates(!candidates);
              setPage(0);
              setTarget(null);
              action.reset();
            }}
          >
            {candidates ? "Ver vinculados" : "Selecionar arquivo da conversa"}
          </Button>
        )}
      </div>
      {q.isPending ? (
        <p>Carregando comprovantes...</p>
      ) : q.isError ? (
        <p role="alert">{registryError(q.error)}</p>
      ) : (
        <>
          <p className="text-sm">
            {q.data.count} arquivos {candidates ? "disponíveis para vincular" : "vinculados"}
          </p>
          {q.data.rows.map((row) => (
            <div key={row.id} className="space-y-2 border rounded-md p-3 text-sm">
              <p className="font-medium">{row.title}</p>
              <p className="break-words">
                {row.file_name} ·{" "}
                {(row.file_size / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} KB
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={locked}
                  onClick={() => action.mutate({ row, kind: "download" })}
                >
                  Baixar arquivo
                </Button>
                {staff && (candidates ? q.data.can_bind : q.data.can_manage) && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={locked}
                    onClick={() => {
                      setTarget({ row, kind: candidates ? "bind" : "unbind" });
                      action.reset();
                      setNotice("");
                    }}
                  >
                    {candidates ? "Vincular à proposta" : "Retirar vínculo"}
                  </Button>
                )}
              </div>
            </div>
          ))}
          {!q.data.count && (
            <p className="text-sm">
              {candidates
                ? "Nenhum arquivo recebido disponível. Envie e confirme o arquivo na área de anexos da conversa antes de vinculá-lo."
                : "Esta proposta não possui comprovantes vinculados."}
            </p>
          )}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!page || locked || q.isFetching}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </Button>
            <span>Página {page + 1}</span>
            <Button
              variant="outline"
              size="sm"
              disabled={(page + 1) * 10 >= q.data.count || locked || q.isFetching}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
          {target && (
            <form
              className="space-y-3 border rounded-md p-3"
              onSubmit={(e) => {
                e.preventDefault();
                action.mutate(target);
              }}
            >
              <fieldset disabled={locked} className="space-y-3">
                <p className="font-medium">
                  {target.kind === "bind" ? "Vincular" : "Retirar vínculo de"} {target.row.title}
                </p>
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" required className="mt-1" />
                  {target.kind === "bind"
                    ? "Conferi o arquivo e confirmo que ele pertence a esta proposta e ficará preservado após a decisão."
                    : "Confirmo retirar este arquivo dos comprovantes da proposta pendente. Ele continuará compartilhado na conversa."}
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit">
                    {action.isPending ? "Registrando..." : "Confirmar vínculo"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setTarget(null)}>
                    Voltar
                  </Button>
                </div>
              </fieldset>
            </form>
          )}
        </>
      )}
      {action.isError && <p role="alert">{registryError(action.error)}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
