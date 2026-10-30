import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { rentalMoney, type RentalClosing } from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { toast } from "sonner";
import { rentalStatement } from '@/lib/rental-statement';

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
export function RentalCash({ closing }: { closing: RentalClosing }) {
  const qc = useQueryClient();
  const key = ["rental-cash", closing.company_id, closing.id];
  const [kind, setKind] = useState<"receipt" | "transfer">("receipt");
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
      const { error } = await supabase.from("rental_cash_entry").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      toast.success("Registro preservado no histórico.");
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const rows = q.data ?? [];
  const downloadPayments = () => {
    const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
    const statement=rentalStatement(closing);
    const payments='<h2>Pagamentos registrados manualmente</h2><p>Registros informados pela imobiliária; confira os comprovantes. Estornos aparecem com valor negativo.</p><table><thead><tr><th>Tipo</th><th>Data</th><th>Valor</th><th>Referência</th></tr></thead><tbody>'+rows.map(row=>'<tr><td>'+escape(row.kind==='receipt'?'Recebimento':'Repasse')+'</td><td>'+escape(row.paid_on)+'</td><td>'+escape(rentalMoney((row.reverses_id?-1:1)*Number(row.amount)))+'</td><td>'+escape(row.reference)+'</td></tr>').join('')+'</tbody></table>';
    const url=URL.createObjectURL(new Blob([statement.html.replace('</body>',payments+'</body>')],{type:'text/html;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`pagamentos-${closing.id}.html`;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const total = (kind: string) =>
    rows
      .filter((x) => x.kind === kind)
      .reduce((n, x) => n + (x.reverses_id ? -1 : 1) * Number(x.amount), 0);
  return (
    <section className="space-y-3 rounded-lg border p-3">
      <h3 className="font-semibold">Recebimentos e repasses</h3>
      <Button variant="outline" disabled={q.isPending||q.isError||q.isFetching||save.isPending} onClick={downloadPayments}>Baixar demonstrativo com pagamentos</Button>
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
            Recebido: {rentalMoney(total("receipt"))} · Repassado: {rentalMoney(total("transfer"))}
          </p>
          <p>
            Locatário pendente:{" "}
            {rentalMoney(closing.snapshot.preview.tenant_total - total("receipt"))} · Repasse
            previsto pendente:{" "}
            {rentalMoney(closing.snapshot.preview.owner_total - total("transfer"))}
          </p>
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
                  disabled={save.isPending}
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
              <Label htmlFor="cash-kind">Tipo de pagamento</Label>
              <select
                id="cash-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
                className="w-full border rounded p-2"
              >
                <option value="receipt">Recebimento do locatário</option>
                <option value="transfer">Repasse ao proprietário</option>
              </select>
              <Label htmlFor="cash-amount">Valor efetivamente pago (R$)</Label>
              <Input
                id="cash-amount"
                name="amount"
                type="number"
                min="0.01"
                max="999999999.99"
                step="0.01"
                required
              />
              <Label htmlFor="cash-date">Data do pagamento</Label>
              <Input id="cash-date" name="paid_on" type="date" required />
              <Label htmlFor="cash-reference">Referência do comprovante / observação</Label>
              <Input id="cash-reference" name="reference" minLength={3} maxLength={500} required />
              <Button disabled={save.isPending} type="submit">
                Registrar pagamento realizado
              </Button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
