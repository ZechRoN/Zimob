import { useEffect, useState } from "react";
import { RentalCash } from '@/components/rental-cash';
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  type RentalClosing as Closing,
  type RentalReview,
  type RentalContract,
  rentalMoney,
  RENTAL_PARTIES,
} from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { rentalStatement } from "@/lib/rental-statement";
import { RentalClosingComparison } from "@/components/rental-closing-comparison";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

function Snapshot({ snapshot }: { snapshot: RentalReview }) {
  const p = snapshot.preview;
  return (
    <div className="space-y-3">
      <div className="space-y-1 text-sm break-words">
        <p>
          <strong>Contrato:</strong> {snapshot.contract.code} · {p.month}
        </p>
        <p>
          <strong>Imóvel:</strong> {snapshot.property.title}
        </p>
        <p>
          <strong>Locador:</strong> {snapshot.landlord.name}
        </p>
        <p>
          <strong>Locatário:</strong> {snapshot.tenant.name}
        </p>
        <p>
          <strong>Vencimento:</strong> {p.due_date.split("-").reverse().join("/")}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {[
          ["Locatário a pagar", p.tenant_total],
          ["Repasse estimado", p.owner_total],
          ["Saldo da imobiliária", p.agency_total],
        ].map(([label, amount]) => (
          <div key={label} className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="font-semibold">{rentalMoney(Number(amount))}</p>
          </div>
        ))}
      </div>
      {p.lines.map((line, index) => (
        <article key={index} className="rounded-md border p-3 text-sm">
          <p className="font-medium">
            {line.title} · {rentalMoney(line.amount)}
          </p>
          <p>
            {RENTAL_PARTIES[line.debtor]} → {RENTAL_PARTIES[line.creditor]}
          </p>
          <p className="text-muted-foreground">{line.basis}</p>
        </article>
      ))}
      <p className="text-xs text-muted-foreground">
        Valores negativos indicam crédito ou saldo a cobrir. Aprovar os valores não emite boleto nem
        registra pagamento ou repasse.
      </p>
    </div>
  );
}

export function RentalClosing({ contract, month }: { contract: RentalContract; month: string }) {
  const qc = useQueryClient();
  const [review, setReview] = useState<RentalReview | null>(null);
  const [view, setView] = useState<Closing | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [page, setPage] = useState(0);
  const key = ["rental-closings", contract.company_id, contract.id, month];
  const history = useQuery({
    queryKey: [...key, page],
    queryFn: async () => {
      const [list, current] = await Promise.all([
        supabase
          .from("rental_closing")
          .select("*", { count: "exact" })
          .eq("company_id", contract.company_id)
          .eq("contract_id", contract.id)
          .eq("month", month + "-01")
          .order("revision", { ascending: false })
          .range(page * 10, page * 10 + 9),
        supabase
          .from("rental_closing")
          .select("id")
          .eq("company_id", contract.company_id)
          .eq("contract_id", contract.id)
          .eq("month", month + "-01")
          .eq("status", "closed")
          .maybeSingle(),
      ]);
      if (list.error) throw list.error;
      if (current.error) throw current.error;
      if (list.count == null) throw new Error("Não foi possível conferir o total de fechamentos. Tente novamente.");
      return { rows: list.data, count: list.count, current: current.data };
    },
  });
  useEffect(() => {
    if (history.data) setPage((value) => Math.min(value, Math.max(0, Math.ceil(history.data.count / 10) - 1)));
  }, [history.data]);
  const prepare = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("zimob_rental_review", {
        input: { contract_id: contract.id, month },
      });
      if (error) throw error;
      const result = data as unknown as RentalReview;
      if (!result.preview.days)
        throw new Error("Esta competência está fora do período do contrato.");
      if (result.contract.status === "draft")
        throw new Error("Ative o contrato antes de fechar a competência.");
      return result;
    },
    onSuccess: (data) => setReview(data),
    onError: (e) => toast.error(registryError(e)),
  });
  const close = useMutation({
    mutationFn: async () => {
      if (!review) throw new Error("Reabra a conferência.");
      const { data, error } = await supabase.rpc("zimob_close_rental", {
        input: {
          contract_id: contract.id,
          month: review.preview.month,
          expected: review as unknown as Json,
        },
      });
      if (error) throw error;
      return data as unknown as Closing;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["rental-closings", contract.company_id, contract.id] });
      setReview(null);
      setView(data);
      setCancelling(false);
      toast.success("Fechamento aprovado. Valores preservados.");
    },
    onError: (e) => {
      qc.invalidateQueries({ queryKey: key });
      toast.error(registryError(e));
    },
    onSettled: () => { qc.invalidateQueries({ queryKey: ["rental-closing-ledger", contract.company_id] }); qc.invalidateQueries({ queryKey: ["rental-pending-closings", contract.company_id] }); },
  });
  const cancel = useMutation({
    mutationFn: async (reason: string) => {
      if (!view) throw new Error("Fechamento não encontrado.");
      const { data, error } = await supabase.rpc("zimob_cancel_rental_closing", {
        input: { id: view.id, reason },
      });
      if (error) throw error;
      return data as unknown as Closing;
    },
    onSuccess: (data) => {
      setView(data);
      setCancelling(false);
      qc.invalidateQueries({ queryKey: key });
      toast.success("Fechamento cancelado; histórico preservado.");
    },
    onError: (e) => toast.error(registryError(e)),
    onSettled: () => { qc.invalidateQueries({ queryKey: ["rental-closing-ledger", contract.company_id] }); qc.invalidateQueries({ queryKey: ["rental-pending-closings", contract.company_id] }); },
  });
  const statement = useMutation({
    mutationFn: async () => {
      if (!view) throw new Error("Fechamento não encontrado.");
      const { data, error } = await supabase.from("rental_closing").select("*")
        .eq("company_id", contract.company_id).eq("contract_id", contract.id).eq("id", view.id).single();
      if (error) throw error;
      return data as unknown as Closing;
    },
    onSuccess: (data) => {
      setView(data);
      const file = rentalStatement(data);
      const url = URL.createObjectURL(new Blob([file.html], { type: "text/html;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url; link.download = file.filename; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast.success("Demonstrativo preparado para download.");
    },
    onError: (e) => toast.error(registryError(e)),
  });
  return (
    <section className="space-y-3 rounded-lg border border-brand/30 bg-brand/5 p-3">
      <h3 className="font-semibold">Fechamento de {month}</h3>
      <p className="text-sm text-muted-foreground">
        Confira e aprove os valores desta competência. Alterações posteriores no contrato ou nos
        encargos não modificam um fechamento aprovado.
      </p>
      {history.isPending ? (
        <p>Carregando fechamentos…</p>
      ) : history.isError ? (
        <div role="alert">
          <p>{registryError(history.error)}</p>
          <Button variant="outline" onClick={() => history.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm">{history.data.count} revisão(ões) de fechamento nesta competência, incluindo canceladas.</p>
          {history.data.current ? (
            <p className="text-sm font-medium">
              Já existe um fechamento vigente nesta competência. A prévia acima pode apresentar
              valores diferentes; consulte os valores aprovados.
            </p>
          ) : (
            <Button
              disabled={contract.status === "draft" || prepare.isPending}
              onClick={() => prepare.mutate()}
            >
              {prepare.isPending ? "Preparando conferência…" : "Conferir e fechar competência"}
            </Button>
          )}
          {contract.status === "draft" && (
            <p className="text-xs text-muted-foreground">
              Ative o contrato para liberar o fechamento.
            </p>
          )}
          {!history.data.rows.length && (
            <p className="text-sm">Nenhum fechamento registrado neste mês.</p>
          )}
          {history.data.rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-md border bg-background p-3">
              <p className="text-sm font-medium">
                Revisão {row.revision} · {row.status === "closed" ? "Aprovado" : "Cancelado"}
              </p>
              <p className="text-sm">
                Locatário: {rentalMoney(row.snapshot.preview.tenant_total)} ·{" "}
                {new Date(row.closed_at).toLocaleString("pt-BR")}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setView(row);
                  setCancelling(false);
                }}
              >
                Consultar valores aprovados
              </Button>
              <RentalClosingComparison closing={row} />
            </article>
          ))}
          {history.data.count > 10 && (
            <div className="flex gap-2">
              <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
                Anterior
              </Button>
              <Button
                variant="outline"
                disabled={(page + 1) * 10 >= history.data.count}
                onClick={() => setPage(page + 1)}
              >
                Próxima
              </Button>
            </div>
          )}
        </>
      )}
      <Dialog
        open={!!review}
        onOpenChange={(open) => {
          if (!open && !close.isPending) setReview(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Conferir fechamento mensal</DialogTitle>
            <DialogDescription>
              Os valores abaixo serão preservados como aprovados. Confira os participantes, itens e
              vencimento antes de confirmar.
            </DialogDescription>
          </DialogHeader>
          {review && <Snapshot snapshot={review} />}
          <div className="flex flex-wrap gap-2">
            <Button disabled={close.isPending || prepare.isPending} onClick={() => close.mutate()}>
              {close.isPending ? "Aprovando…" : "Confirmar valores e fechar"}
            </Button>
            <Button
              variant="outline"
              disabled={close.isPending || prepare.isPending}
              onClick={() => prepare.mutate()}
            >
              Atualizar conferência
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!view}
        onOpenChange={(open) => {
          if (!open && !cancel.isPending && !statement.isPending) {
            setView(null);
            setCancelling(false);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Fechamento — revisão {view?.revision}</DialogTitle>
            <DialogDescription>
              {view?.status === "closed"
                ? "Registro aprovado e preservado."
                : "Registro cancelado, mantido no histórico."}
            </DialogDescription>
          </DialogHeader>
          {view && (
            <>
              <p className="text-xs text-muted-foreground">
                Registro: {view.id} · Aprovado em {new Date(view.closed_at).toLocaleString("pt-BR")}
              </p>
              <Snapshot snapshot={view.snapshot} />
              <RentalCash key={view.id} closing={view} />
              <Button variant="outline" disabled={statement.isPending || cancel.isPending} onClick={() => statement.mutate()}>
                {statement.isPending ? "Preparando demonstrativo…" : "Baixar demonstrativo mensal"}
              </Button>
              <p className="text-xs text-muted-foreground">Arquivo para abrir no navegador e imprimir ou salvar em PDF. A situação do fechamento será conferida novamente antes do download.</p>
              {view.cancellation_reason && (
                <p className="whitespace-pre-wrap text-sm">
                  Motivo do cancelamento: {view.cancellation_reason}
                </p>
              )}
              {view.status === "closed" && !cancelling && (
                <Button variant="outline" disabled={statement.isPending} onClick={() => setCancelling(true)}>
                  Cancelar este fechamento
                </Button>
              )}
              {cancelling && (
                <form
                  className="space-y-3 rounded-md border p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    cancel.mutate(String(new FormData(e.currentTarget).get("reason") || "").trim());
                  }}
                >
                  <p className="text-sm">
                    O registro será preservado como cancelado. Um novo fechamento terá outra
                    revisão. Esta ação não cancela boleto ou pagamento bancário.
                  </p>
                  <Label htmlFor="closing-reason">Motivo do cancelamento</Label>
                  <Textarea
                    id="closing-reason"
                    name="reason"
                    required
                    minLength={3}
                    maxLength={1000}
                    disabled={cancel.isPending}
                  />
                  <Button disabled={cancel.isPending || statement.isPending} type="submit">
                    Confirmar cancelamento do fechamento
                  </Button>
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
