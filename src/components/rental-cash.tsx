import { useEffect, useId, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { rentalMoney, type RentalClosing } from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { toast } from "sonner";
import { rentalStatement, rentalTransferStatement } from '@/lib/rental-statement';
import { cashSummary } from '@/lib/rental-cash-summary';

function downloadStatement({ html, filename }: { html: string; filename: string }) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export type CashEntry = {
  id: string;
  company_id: string;
  closing_id: string;
  kind: "receipt" | "transfer";
  amount: number;
  paid_on: string;
  reference: string;
  reverses_id: string | null;
  created_by: string;
  created_at: string;
};
export function RentalCash({
  closing,
  onBusyChange,
  initialKind = "receipt",
}: {
  closing: RentalClosing;
  onBusyChange?: (busy: boolean) => void;
  initialKind?: CashEntry["kind"];
}) {
  const formId = useId();
  const qc = useQueryClient();
  const key = ["rental-cash", closing.company_id, closing.id];
  const [kind, setKind] = useState<CashEntry["kind"]>(initialKind);
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("rental_cash_entry")
        .select("*", { count: "exact" })
        .eq("company_id", closing.company_id)
        .eq("closing_id", closing.id)
        .order("created_at");
      if (error) throw error;
      if (count == null || count !== data.length)
        throw new Error("Não foi possível conferir todos os pagamentos. Totais indisponíveis.");
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (payload: Omit<CashEntry, "id" | "created_at" | "created_by">) => {
      const { data, error } = await supabase.from("rental_cash_entry").insert(payload).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id, payload) => {
      await qc.invalidateQueries({ queryKey: key });
      if (payload.kind === "transfer" && !payload.reverses_id) {
        toast.success("Repasse registrado. O extrato do proprietário está disponível.");
      } else if (payload.kind === "receipt" && !payload.reverses_id) {
        if (initialKind === "transfer") {
          downloadStatement(rentalTransferStatement(closing, { ...payload, id }, false, "receipt"));
        }
        toast.success("Recebimento registrado. O demonstrativo do proprietário está disponível.");
      } else {
        toast.success("Registro preservado no histórico.");
      }
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const downloadTransfer = useMutation({
    mutationFn: async (row: CashEntry) => {
      const [currentClosing, reversal] = await Promise.all([
        supabase.from("rental_closing").select("*").eq("id", closing.id)
          .eq("company_id", closing.company_id).single(),
        supabase.from("rental_cash_entry").select("id").eq("reverses_id", row.id)
          .eq("company_id", closing.company_id).eq("closing_id", closing.id).maybeSingle(),
      ]);
      if (currentClosing.error) throw currentClosing.error;
      if (reversal.error) throw reversal.error;
      return rentalTransferStatement(currentClosing.data as unknown as RentalClosing, row, !!reversal.data, row.kind);
    },
    onSuccess: downloadStatement,
    onError: (error) => toast.error(registryError(error)),
  });
  const busy = save.isPending || downloadTransfer.isPending;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  const rows = q.data ?? [];
  const receipt=cashSummary(closing.snapshot.preview.tenant_total,rows.filter(row=>row.kind==='receipt'));
  const transfer=cashSummary(closing.snapshot.preview.owner_total,rows.filter(row=>row.kind==='transfer'));
  const labels:Record<string,string>={open:'Em aberto',partial:'Parcial',settled:'Valor previsto registrado',excess:'Valor excedente — conferir'};
  const downloadPayments = () => {
    const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
    const statement=rentalStatement(closing);
    const summary=`<h2>Resumo de pagamentos manuais</h2><p>Recebido: ${escape(rentalMoney(receipt.paid))} · Repassado: ${escape(rentalMoney(transfer.paid))}</p><p>Pendente do locatário: ${escape(rentalMoney(receipt.pending))} · Repasse pendente: ${escape(rentalMoney(transfer.pending))}</p><p>Excedente recebido: ${escape(rentalMoney(receipt.excess))} · Excedente repassado: ${escape(rentalMoney(transfer.excess))}</p>`;
    const payments='<h2>Pagamentos registrados manualmente</h2><p>Registros informados pela imobiliária; confira os comprovantes. Estornos aparecem com valor negativo.</p><table><thead><tr><th>Tipo</th><th>Data</th><th>Valor</th><th>Referência</th></tr></thead><tbody>'+rows.map(row=>'<tr><td>'+escape(row.kind==='receipt'?'Recebimento':'Repasse')+'</td><td>'+escape(row.paid_on)+'</td><td>'+escape(rentalMoney((row.reverses_id?-1:1)*Number(row.amount)))+'</td><td>'+escape(row.reference)+'</td></tr>').join('')+'</tbody></table>';
    const url=URL.createObjectURL(new Blob([statement.html.replace('</body>',summary+payments+'</body>')],{type:'text/html;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`pagamentos-${closing.id}.html`;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  return (
    <section className="space-y-3 rounded-lg border p-3">
      <h3 className="font-semibold">Recebimentos e repasses</h3>
      <Button variant="outline" disabled={q.isPending||q.isError||q.isFetching||busy} onClick={downloadPayments}>Baixar demonstrativo com pagamentos</Button>
      <p className="text-xs text-muted-foreground">
        Registro manual de pagamento já realizado. Informe a referência do comprovante. Não emite
        nem dá baixa em boleto bancário.
      </p>
      {q.isPending ? (
        <p>Carregando pagamentos…</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{registryError(q.error)}</p>
          <Button onClick={() => q.refetch()}>Tentar novamente</Button>
        </div>
      ) : (
        <>
          <p>
            Recebido: {rentalMoney(receipt.paid)} · Repassado: {rentalMoney(transfer.paid)}
          </p>
          <p>
            Locatário pendente:{" "}
            {rentalMoney(receipt.pending)} · Repasse
            previsto pendente:{" "}
            {rentalMoney(transfer.pending)}
          </p>
          <p className="text-sm">Recebimento: {labels[receipt.status]} · Repasse: {labels[transfer.status]}</p>
          {closing.snapshot.preview.owner_total<0&&<p className="text-sm">Saldo do locador a cobrir no fechamento: {rentalMoney(-closing.snapshot.preview.owner_total)}. Não há repasse positivo previsto.</p>}
          {closing.snapshot.preview.tenant_total<0&&<p className="text-sm">Crédito previsto ao locatário: {rentalMoney(-closing.snapshot.preview.tenant_total)}. Não há cobrança positiva prevista.</p>}
          {(receipt.excess>0||transfer.excess>0)&&<p role="alert" className="rounded border p-3 text-sm">Excedente recebido: {rentalMoney(receipt.excess)} · Excedente repassado: {rentalMoney(transfer.excess)}. Confira os comprovantes; nenhum crédito futuro será lançado automaticamente.</p>}
          {rows.map((row) => (
            <article key={row.id} className="rounded border p-2 text-sm">
              <p>
                {row.reverses_id ? "Estorno" : row.kind === "receipt" ? "Recebimento" : "Repasse"} ·{" "}
                {rentalMoney(Number(row.amount))} · {row.paid_on}
              </p>
              <p className="whitespace-pre-wrap break-words">{row.reference}</p>
              {!row.reverses_id && !rows.some((x) => x.reverses_id === row.id) && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const reason = window.prompt("Motivo do estorno (mínimo 3 caracteres)");
                    if (reason && reason.trim().length >= 3)
                      save.mutate({
                        company_id: row.company_id,
                        closing_id: row.closing_id,
                        kind: row.kind,
                        amount: row.amount,
                        paid_on: new Date().toLocaleDateString("en-CA"),
                        reference: reason.trim(),
                        reverses_id: row.id,
                      });
                  }}
                >
                  Estornar
                </Button>
              )}
              {row.kind === "receipt" && !row.reverses_id && (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => downloadTransfer.mutate(row)}>
                  Baixar demonstrativo do proprietário
                </Button>
              )}
              {row.kind === "transfer" && !row.reverses_id && (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => downloadTransfer.mutate(row)}>
                  Baixar extrato do proprietário
                </Button>
              )}
            </article>
          ))}
          {closing.status === "closed" && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fd = new FormData(form);
                save.mutate(
                  {
                    company_id: closing.company_id,
                    closing_id: closing.id,
                    kind,
                    amount: Number(fd.get("amount")),
                    paid_on: String(fd.get("paid_on")),
                    reference: String(fd.get("reference")).trim(),
                    reverses_id: null,
                  },
                  { onSuccess: () => form.reset() },
                );
              }}
            >
              <Label htmlFor={formId + "-kind"}>Tipo de pagamento</Label>
              <select
                id={formId + "-kind"}
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
                disabled={busy}
                className="w-full border rounded p-2"
              >
                <option value="receipt">Recebimento do locatário</option>
                <option value="transfer">Repasse ao proprietário</option>
              </select>
              <Label htmlFor={formId + "-amount"}>Valor efetivamente pago (R$)</Label>
              <Input
                id={formId + "-amount"}
                name="amount"
                type="number"
                min="0.01"
                max="999999999.99"
                step="0.01"
                required
              />
              <Label htmlFor={formId + "-date"}>Data do pagamento</Label>
              <Input id={formId + "-date"} name="paid_on" type="date" required />
              <Label htmlFor={formId + "-reference"}>Referência do comprovante / observação</Label>
              <Input id={formId + "-reference"} name="reference" minLength={3} maxLength={500} required />
              <Button disabled={busy} type="submit">
                {kind === "transfer" ? "Registrar repasse realizado" : "Registrar pagamento realizado"}
              </Button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
