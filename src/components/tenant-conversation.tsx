import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { registryError } from "@/lib/people-property";
import { dateTimeBR } from "@/lib/format";
import { PortalAttachments } from "@/components/portal-attachments";

export function TenantConversation({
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
    [id, setId] = useState(() => crypto.randomUUID());
  const [filesBusy, setFilesBusy] = useState(false);
  const q = useQuery({
    queryKey: ["tenant-conversation", user?.id, occurrenceId, page],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_tenant_conversation", {
        input: { id: occurrenceId, page },
      });
      if (error) throw error;
      return data as unknown as {
        count: number;
        rows: { id: string; body: string; sender: string; created_at: string }[];
      };
    },
  });
  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("zimob_tenant_conversation", {
        input: { id: occurrenceId, action: "send", body: body.trim(), message_id: id },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setBody("");
      setId(crypto.randomUUID());
      setPage(0);
      void q.refetch();
    },
  });
  useEffect(() => {
    onBusyChange(send.isPending || filesBusy);
    return () => onBusyChange(false);
  }, [send.isPending, filesBusy, onBusyChange]);
  return (
    <section className="rounded-xl border p-4 space-y-3">
      <h3 className="font-semibold">Conversa com {staff ? "o locatário" : "a imobiliária"}</h3>
      <p className="text-sm text-muted-foreground">
        {staff
          ? "Mensagens enviadas aqui são compartilhadas com o locatário liberado no contrato. O primeiro envio também libera o título e andamento deste atendimento no portal dele."
          : "Combine o atendimento com a imobiliária. Enviar mensagem não autoriza desconto no aluguel."}{" "}
        Registros internos e a conversa do proprietário ficam separados.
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
        <p role="status">Carregando mensagens…</p>
      ) : q.isError ? (
        <p role="alert">{registryError(q.error)}</p>
      ) : (
        <>
          <p className="text-sm">{q.data.count} mensagem(ns)</p>
          {[...q.data.rows].reverse().map((message) => (
            <article key={message.id} className="rounded-lg border p-3 text-sm">
              <p className="text-xs text-muted-foreground">
                {message.sender === "agency" ? "Imobiliária" : "Locatário"} ·{" "}
                {dateTimeBR(message.created_at)}
              </p>
              <p className="whitespace-pre-wrap break-words mt-1">{message.body}</p>
            </article>
          ))}
          <div className="flex gap-2 items-center">
            <Button
              size="sm"
              variant="outline"
              disabled={!page || send.isPending}
              onClick={() => setPage((v) => v - 1)}
            >
              Mais recentes
            </Button>
            <span className="text-sm">Página {page + 1}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={(page + 1) * 20 >= q.data.count || send.isPending}
              onClick={() => setPage((v) => v + 1)}
            >
              Anteriores
            </Button>
          </div>
        </>
      )}
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          send.mutate();
        }}
      >
        <Label htmlFor={"tenant-message-" + occurrenceId}>Nova mensagem compartilhada</Label>
        <Textarea
          id={"tenant-message-" + occurrenceId}
          value={body}
          maxLength={5000}
          required
          disabled={send.isPending}
          onChange={(e) => {
            setBody(e.target.value);
            setId(crypto.randomUUID());
            send.reset();
          }}
        />
        {send.isError && (
          <p role="alert" className="text-sm text-destructive">
            {registryError(send.error)}. Você pode tentar novamente sem duplicar a mensagem.
          </p>
        )}
        <Button disabled={send.isPending || !body.trim()}>
          {send.isPending ? "Enviando…" : "Enviar mensagem"}
        </Button>
      </form>
      <PortalAttachments
        occurrenceId={occurrenceId}
        role="tenant"
        disabled={send.isPending}
        onBusyChange={setFilesBusy}
      />
    </section>
  );
}
