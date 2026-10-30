import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { type RentalContract, type RentalPreview as Preview, RENTAL_PARTIES } from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { rentalMoney as brl } from "@/lib/rentals";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { RentalClosing } from "@/components/rental-closing";

export function RentalPreview({ contract, initialMonth }: { contract: RentalContract; initialMonth?: string }) {
  const [month, setMonth] = useState(initialMonth || contract.start_date.slice(0, 7));
  const validMonth = /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month);
  const q = useQuery({
    queryKey: ["rental-preview", contract.company_id, contract.id, month, contract.updated_at],
    enabled: validMonth,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_rental_preview", {
        input: { contract_id: contract.id, month },
      });
      if (error) throw error;
      return data as unknown as Preview;
    },
  });
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">Prévia mensal</h3>
      <p className="text-sm text-muted-foreground">
        Simulação por competência. Não emite boleto, não registra recebimento e não autoriza
        repasse. {contract.status === "draft" && "Contrato ainda em rascunho."}
      </p>
      <div>
        <Label htmlFor="preview-month">Competência da prévia</Label>
        <Input
          id="preview-month"
          type="month"
          value={month}
          min="1900-01"
          max="2199-12"
          onChange={(e) => setMonth(e.target.value)}
          className="max-w-xs"
        />
      </div>
      {!validMonth ? (
        <p>Selecione uma competência válida.</p>
      ) : q.isPending || q.isFetching ? (
        <p role="status">Atualizando aluguel, encargos e totais desta competência…</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{registryError(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm">
            {q.data.days} de {q.data.month_days} dias no mês · Vencimento calculado:{" "}
            {q.data.due_date.split("-").reverse().join("/")}
          </p>
          <p className="text-sm text-muted-foreground">Só entram os encargos cuja primeira e última competência incluam {month}. Confira essas datas no cadastro do encargo. O mês de vencimento pode ser diferente da competência.</p>
          {!q.data.days && (
            <p className="rounded-md border p-3">
              Competência fora do período do contrato. Nenhum valor calculado.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["Locatário a pagar", q.data.tenant_total],
              ["Repasse estimado ao locador", q.data.owner_total],
              ["Saldo da imobiliária", q.data.agency_total],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border p-3">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="font-semibold">{brl(Number(value))}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Valores negativos indicam crédito ao locatário ou saldo a cobrir pelo
            locador/imobiliária. O repasse depende de recebimento e conferência posteriores.
          </p>
          <div className="space-y-2">
            {q.data.lines.map((line, i) => (
              <article key={i} className="rounded-lg border p-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <h4 className="font-medium">{line.title}</h4>
                  <span>{brl(line.amount)}</span>
                </div>
                <p className="text-sm">
                  {RENTAL_PARTIES[line.debtor]} → {RENTAL_PARTIES[line.creditor]}
                </p>
                <p className="text-xs text-muted-foreground">{line.basis}</p>
              </article>
            ))}
          </div>
        </>
      )}
      {validMonth && <RentalClosing key={month} contract={contract} month={month} />}
    </section>
  );
}
