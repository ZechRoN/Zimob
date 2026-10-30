import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { registryError } from "@/lib/people-property";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PortalAttachments } from "@/components/portal-attachments";
import { PortalQuotes } from "@/components/portal-quotes";
import { PortalServiceUpdate } from "@/components/portal-service-update";
type Message = { id: string; body: string; sender: "agency" | "landlord"; created_at: string };
export function PortalConversation({
  occurrenceId,
  staff = false,
  onBusyChange,
}: {
  occurrenceId: string;
  staff?: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const { user } = useAuth();
  const [page, setPage] = useState(0),
    [body, setBody] = useState(""),
    [messageId, setMessageId] = useState(() => crypto.randomUUID());
  const [notice, setNotice] = useState("");
  const [filesBusy, setFilesBusy] = useState(false);
  const [quotesBusy, setQuotesBusy] = useState(false);
  const q = useQuery({
    queryKey: ["portal-conversation", user?.id, occurrenceId, page],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_portal_conversation", {
        input: { id: occurrenceId, page },
      });
      if (error) throw error;
      const result = data as unknown as { count: number; rows: Message[] };
      if (!result || !Number.isSafeInteger(result.count) || !Array.isArray(result.rows))
        throw new Error("Não foi possível conferir a conversa.");
      return result;
    },
  });
  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("zimob_portal_conversation", {
        input: { id: occurrenceId, action: "send", message_id: messageId, body },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setBody("");
      setMessageId(crypto.randomUUID());
      setPage(0);
      q.refetch();
      setNotice("Mensagem enviada.");
    },
  });
  useEffect(() => {
    onBusyChange(send.isPending || filesBusy || quotesBusy);
    return () => onBusyChange(false);
  }, [send.isPending, filesBusy, quotesBusy, onBusyChange]);
  return (
    <section className="space-y-4 rounded-xl border p-4">
      <h3 className="font-semibold">Mensagens do atendimento</h3>
      <p className="text-sm text-muted-foreground">
        {staff
          ? "O que você enviar aqui ficará visível no portal dos proprietários liberados para este contrato. Comentários do histórico interno não são compartilhados."
          : "Use esta conversa para combinar o atendimento. Enviar uma mensagem não aprova orçamento nem autoriza desconto no aluguel."}{" "}
        Não há envio automático por email.
      </p>
      <Button
        variant="outline"
        size="sm"
        disabled={q.isFetching || send.isPending}
        onClick={() => q.refetch()}
      >
        Atualizar conversa
      </Button>
      {q.isPending ? (
        <p>Carregando conversa…</p>
      ) : q.isError ? (
        <p role="alert">{registryError(q.error)}</p>
      ) : (
        <>
          <p className="text-sm">{q.data.count} mensagem(ns) · mais recentes primeiro</p>
          {q.data.rows.map((m) => (
            <article key={m.id} className="space-y-2 rounded-lg border p-3 text-sm">
              <p className="text-muted-foreground">
                {m.sender === "agency" ? "Imobiliária" : "Proprietário"} ·{" "}
                {new Date(m.created_at).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" })}
              </p>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
            </article>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={!page || q.isFetching || send.isPending}
              onClick={() => setPage(page - 1)}
            >
              Mais recentes
            </Button>
            <span>Página {page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * 20 >= q.data.count || q.isFetching || send.isPending}
              onClick={() => setPage(page + 1)}
            >
              Mais antigas
            </Button>
          </div>
        </>
      )}
      {
        <PortalServiceUpdate
          key={occurrenceId}
          owner={!staff}
          occurrenceId={occurrenceId}
          disabled={send.isPending || filesBusy || quotesBusy || q.isPending || q.isError}
          hasDraft={!!body.trim()}
          onPrepare={(message) => {
            setBody(message);
            setMessageId(crypto.randomUUID());
            setNotice("Mensagem preparada. Confira o texto antes de enviar.");
            send.reset();
          }}
        />
      }
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setNotice("");
          send.mutate();
        }}
      >
        <Label htmlFor={"portal-message-" + occurrenceId}>Mensagem compartilhada</Label>
        <Textarea
          id={"portal-message-" + occurrenceId}
          required
          maxLength={5000}
          value={body}
          disabled={send.isPending || filesBusy || quotesBusy}
          onChange={(e) => {
            setBody(e.target.value);
            setMessageId(crypto.randomUUID());
            setNotice("");
            send.reset();
          }}
        />
        {send.isError && <p role="alert">{registryError(send.error)}</p>}
        {notice && <p role="status">{notice}</p>}
        <Button
          disabled={
            send.isPending || filesBusy || quotesBusy || q.isPending || q.isError || !body.trim()
          }
        >
          {send.isPending
            ? "Enviando…"
            : staff
              ? "Enviar ao portal do proprietário"
              : "Enviar à imobiliária"}
        </Button>
      </form>
      <PortalAttachments
        occurrenceId={occurrenceId}
        disabled={send.isPending || quotesBusy}
        onBusyChange={setFilesBusy}
      />
      <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">Orçamentos e decisões (opcional)</summary><PortalQuotes
        occurrenceId={occurrenceId}
        staff={staff}
        disabled={send.isPending || filesBusy}
        onBusyChange={setQuotesBusy}
      /></details>
    </section>
  );
}
