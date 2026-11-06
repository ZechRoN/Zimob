import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { rentalMoney, RENTAL_PARTIES, type RentalParty } from "@/lib/rentals";
import { dateBR } from "@/lib/format";
import { Button } from "@/components/ui/button";
type Statement = {
  id: string;
  code: string;
  title: string;
  company: string;
  month: string;
  revision: number;
  status: string;
  due_date: string;
  expected: number;
  received: number;
  transferred?: number;
  lines: { title: string; amount: number; debtor: RentalParty; creditor: RentalParty }[];
  payments: { kind: string; amount: number; paid_on: string; reversal: boolean }[];
};
const esc = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
function downloadStatement(row: Statement, mode: "tenant" | "landlord") {
  const money = (n: number) => esc(rentalMoney(n));
  const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Demonstrativo ${esc(row.code)}</title><style>body{font:15px Arial;max-width:850px;margin:40px auto;padding:0 20px;color:#172033}table{border-collapse:collapse;width:100%;margin:20px 0}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}.note{color:#546174;font-size:13px}@media print{button{display:none}}</style><h1>Demonstrativo de ${mode === "tenant" ? "locação" : "repasse"}</h1><p>${esc(row.company)} · ${esc(row.code)} · ${esc(row.title)}</p><p>Competência ${esc(row.month)} · Revisão ${row.revision} · ${row.status === "cancelled" ? "CANCELADO" : "Aprovado"}</p><p>Vencimento: ${esc(dateBR(row.due_date))}</p><p>Valor previsto: ${money(row.expected)} · Recebimentos registrados: ${money(row.received)} ${mode === "landlord" ? `· Repasses registrados: ${money(row.transferred ?? 0)}` : ""}</p><table><thead><tr><th>Item</th><th>Valor</th><th>Débito → Crédito</th></tr></thead><tbody>${row.lines.map((l) => `<tr><td>${esc(l.title)}</td><td>${money(l.amount)}</td><td>${esc(RENTAL_PARTIES[l.debtor])} → ${esc(RENTAL_PARTIES[l.creditor])}</td></tr>`).join("")}</tbody></table><h2>Registros de pagamento</h2>${row.payments.map((p) => `<p>${esc(dateBR(p.paid_on))} · ${p.kind === "receipt" ? "Recebimento" : "Repasse"}${p.reversal ? " — estorno" : ""}: ${money(p.amount)}</p>`).join("") || "<p>Nenhum pagamento registrado.</p>"}<p class="note">Informações registradas manualmente pela imobiliária. Este documento não é boleto, nota fiscal nem confirmação bancária. Fechamentos cancelados permanecem no histórico e não representam cobrança vigente. Use a opção Imprimir do navegador para salvar em PDF.</p></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `demonstrativo-${row.month}-${row.id}.html`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function PortalStatements({ mode }: { mode: "tenant" | "landlord" }) {
  const { user } = useAuth();
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ["portal-statements", user?.id, mode, page],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_portal_statements", {
        input: { mode, page },
      });
      if (error) throw error;
      return data as unknown as { count: number; rows: Statement[] };
    },
  });
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Meus demonstrativos</h2>
        <Button variant="outline" disabled={q.isFetching} onClick={() => q.refetch()}>
          Atualizar
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Valores dos fechamentos e pagamentos registrados pela imobiliária. Recebimento e repasse são
        registros manuais; não representam confirmação automática do banco.
      </p>
      {q.isPending ? (
        <p role="status">Carregando demonstrativos…</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{q.error.message}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm">{q.data.count} demonstrativo(s)</p>
          {!q.data.rows.length && (
            <p>Nenhum demonstrativo liberado para os seus contratos nesta página.</p>
          )}
          {q.data.rows.map((row) => (
            <article key={row.id} className="rounded-xl border p-4 space-y-3">
              <p className="text-xs text-muted-foreground">
                {row.company} · {row.code} · {row.title}
              </p>
              <h3 className="font-semibold">
                {row.month.split("-").reverse().join("/")} · Revisão {row.revision} ·{" "}
                {row.status === "cancelled" ? "Cancelado" : "Aprovado"}
              </h3>
              {row.status === "cancelled" && (
                <p className="text-sm text-destructive">
                  Registro histórico cancelado. Confira a revisão vigente antes de qualquer
                  pagamento.
                </p>
              )}
              <p className="text-sm">Vencimento: {dateBR(row.due_date)}</p>
              <p className="text-sm">
                {mode === "tenant" ? "Valor previsto para o locatário" : "Repasse previsto"}:{" "}
                <strong>{rentalMoney(row.expected)}</strong>
              </p>
              <p className="text-sm">
                Recebimentos registrados: {rentalMoney(row.received)}
                {mode === "landlord" && (
                  <> · Repasses registrados: {rentalMoney(row.transferred ?? 0)}</>
                )}
              </p>
              <details>
                <summary className="cursor-pointer text-sm font-medium">
                  Itens e pagamentos registrados
                </summary>
                <div className="mt-3 space-y-2 text-sm">
                  {row.lines.map((line, i) => (
                    <p key={i}>
                      {line.title}: {rentalMoney(line.amount)} · {RENTAL_PARTIES[line.debtor]} →{" "}
                      {RENTAL_PARTIES[line.creditor]}
                    </p>
                  ))}
                  {row.payments.map((payment, i) => (
                    <p key={"p" + i}>
                      {dateBR(payment.paid_on)} ·{" "}
                      {payment.kind === "receipt" ? "Recebimento" : "Repasse"}
                      {payment.reversal ? " (estorno)" : ""}: {rentalMoney(payment.amount)}
                    </p>
                  ))}
                </div>
              </details>
              <Button variant="outline" onClick={() => downloadStatement(row, mode)}>
                Baixar demonstrativo
              </Button>
            </article>
          ))}
          <div className="flex justify-end items-center gap-3">
            <Button
              variant="outline"
              disabled={!page || q.isFetching}
              onClick={() => setPage((v) => v - 1)}
            >
              Anterior
            </Button>
            <span className="text-sm">Página {page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * 20 >= q.data.count || q.isFetching}
              onClick={() => setPage((v) => v + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
