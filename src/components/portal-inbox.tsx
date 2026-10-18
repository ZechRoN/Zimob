import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { registryError } from "@/lib/people-property";
import { PortalConversation } from "@/components/portal-conversation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type Notice = {
  id: string;
  title: string;
  code: string;
  unread_count: number;
  latest_message_id: string;
  latest_at: string;
};
export function PortalInbox({
  companyId,
  allowed = true,
  preferences = false,
}: {
  companyId?: string;
  allowed?: boolean;
  preferences?: boolean;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [view, setView] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const mode = companyId ? "staff" : "owner";
  const q = useQuery({
    queryKey: ["portal-inbox", user?.id, mode, companyId, page],
    enabled: !!user && allowed,
    staleTime: 0,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_portal_inbox", {
        input: { mode, company_id: companyId, page },
      });
      if (error) throw error;
      return data as { count: number; total_unread: number; rows: Notice[] };
    },
  });
  const read = useMutation({
    mutationFn: async (row: Notice) => {
      const { error } = await supabase.rpc("zimob_portal_read", {
        input: { mode, company_id: companyId, id: row.id, message_id: row.latest_message_id },
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["portal-inbox"] }),
  });
  const locked = busy || read.isPending;
  return (
    <>
      <button
        type="button"
        aria-label="Avisos do portal"
        onClick={() => setOpen(true)}
        className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg border border-app-border bg-app-card text-app-text-muted hover:text-primary transition"
      >
        <Bell className="h-4 w-4" />
        {allowed && !q.isError && !!q.data?.total_unread && (
          <span className="absolute -right-1 -top-1 rounded-full bg-primary px-1 text-[10px] text-primary-foreground">
            {q.data.total_unread > 99 ? "99+" : q.data.total_unread}
          </span>
        )}
      </button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!locked) {
            setOpen(value);
            setView(null);
          }
        }}
      >
        <DialogContent
          className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
          onEscapeKeyDown={(e) => {
            if (locked) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (locked) e.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>{view ? view.title : "Avisos do portal"}</DialogTitle>
            <DialogDescription>
              Novas solicitações e mensagens compartilhadas entre proprietário e imobiliária. Anexos
              e mudanças de status ainda não geram avisos.
            </DialogDescription>
          </DialogHeader>
          {view ? (
            <>
              <Button variant="outline" disabled={locked} onClick={() => setView(null)}>
                Voltar aos avisos
              </Button>
              <PortalConversation
                occurrenceId={view.id}
                staff={mode === "staff"}
                onBusyChange={setBusy}
              />
            </>
          ) : !allowed ? (
            <p>
              Os atendimentos do portal ficam disponíveis para a equipe autorizada da imobiliária.
            </p>
          ) : (
            <div className="space-y-3">
              <Button
                variant="outline"
                disabled={q.isFetching || locked}
                onClick={() => q.refetch()}
              >
                Atualizar avisos
              </Button>
              {q.isPending ? (
                <p>Carregando avisos...</p>
              ) : q.isError ? (
                <p role="alert">{registryError(q.error)}</p>
              ) : (
                <>
                  <p>
                    {q.data.count} atendimentos com {q.data.total_unread} mensagens para conferir.
                  </p>
                  {q.data.rows.map((row) => (
                    <div key={row.id} className="rounded-lg border p-3 space-y-2">
                      <p className="font-medium">{row.title}</p>
                      <p className="text-sm text-muted-foreground">
                        Contrato {row.code || "sem código"} · {row.unread_count} mensagens ·{" "}
                        {new Date(row.latest_at).toLocaleString("pt-BR", {
                          timeZone: "America/Fortaleza",
                        })}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" disabled={locked} onClick={() => setView(row)}>
                          Abrir conversa
                        </Button>
                        <Button disabled={locked} onClick={() => read.mutate(row)}>
                          Marcar como conferido
                        </Button>
                      </div>
                    </div>
                  ))}
                  {!q.data.count && <p>Nenhuma mensagem pendente de conferência.</p>}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      disabled={!page || locked}
                      onClick={() => setPage(page - 1)}
                    >
                      Anterior
                    </Button>
                    <span>Página {page + 1}</span>
                    <Button
                      variant="outline"
                      disabled={(page + 1) * 10 >= q.data.count || locked}
                      onClick={() => setPage(page + 1)}
                    >
                      Próxima
                    </Button>
                  </div>
                </>
              )}
              {read.isError && <p role="alert">{registryError(read.error)}</p>}
              <p className="text-sm text-muted-foreground">
                Abrir a conversa não marca os avisos como conferidos. A conferência vale apenas para
                sua conta e não aprova despesas nem encerra o atendimento.
              </p>
            </div>
          )}
          {preferences && !locked && (
            <Link
              to="/app/configuracoes"
              search={{ tab: "notificacoes" }}
              onClick={() => {
                setOpen(false);
                setView(null);
              }}
              className="text-sm text-primary underline"
            >
              Preferências de notificações
            </Link>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
