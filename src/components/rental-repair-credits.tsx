import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { type RentalOccurrence } from "@/lib/rental-occurrences";
import { registryError } from "@/lib/people-property";
import { rentalMoney } from "@/lib/rentals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RentalRepairCredits({ row, disabled, onBusyChange, onStale }: {
  row: RentalOccurrence;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onStale: () => void;
}) {
  const qc = useQueryClient();
  const key = ["repair-credits", row.company_id, row.id];
  const [page, setPage] = useState(0);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const credits = useQuery({
    queryKey: [...key, page],
    queryFn: async () => {
      const { data, error, count } = await supabase.from("rental_repair_credit").select("*", { count: "exact" })
        .eq("company_id", row.company_id).eq("occurrence_id", row.id)
        .order("created_at", { ascending: false }).order("id").range(page * 10, page * 10 + 9);
      if (error) throw error;
      return { rows: data, count: count || 0 };
    },
  });
  const [search, setSearch] = useState("");
  const proofs = useQuery({
    queryKey: ["repair-proofs", row.company_id, row.id, search],
    queryFn: async () => {
      let query = supabase.from("rental_document").select("id,title,file_name")
        .eq("company_id", row.company_id).eq("occurrence_id", row.id).eq("status", "ready").eq("archived", false);
      if (search.trim()) query = query.ilike("title", `%${search.trim().replace(/[%_]/g, "")}%`);
      const { data, error } = await query.order("created_at", { ascending: false }).order("id").limit(30);
      if (error) throw error;
      return data;
    },
  });
  const mutation = useMutation({
    mutationFn: async ({ kind, data }: { kind: "create" | "cancel"; data: FormData }) => {
      const input = kind === "create" ? {
        occurrence_id: row.id, expected: row.updated_at, month: String(data.get("month")),
        amount: Number(data.get("amount")), document_id: String(data.get("document")),
        reason: String(data.get("reason")), paid_by_tenant: data.get("paid") === "on",
      } : { id: cancelId, reason: String(data.get("reason")) };
      const { error } = await supabase.rpc(kind === "create" ? "zimob_create_repair_credit" : "zimob_cancel_repair_credit", { input });
      if (error) throw error;
    },
    onSuccess: (_, { kind }) => {
      setCancelId(null);
      setFormKey((v) => v + 1);
      setPage(0);
      toast.success(kind === "create" ? "Crédito registrado na competência" : "Crédito cancelado e preservado no histórico");
      for (const prefix of [key, ["occurrence-events", row.company_id, row.id], ["rental-preview", row.company_id, row.contract_id], ["rental-closings", row.company_id, row.contract_id]]) {
        qc.invalidateQueries({ queryKey: prefix });
      }
    },
    onError: (error) => {
      const message = registryError(error);
      if (message.includes("Ocorrência atualizada")) onStale();
      toast.error(message);
    },
  });
  useEffect(() => {
    onBusyChange(mutation.isPending);
    return () => onBusyChange(false);
  }, [mutation.isPending, onBusyChange]);
  const eligible = row.status === "completed" && !!row.approved_by && (row.cost_party === "landlord" || row.cost_party === "agency");
  const busy = disabled || mutation.isPending;
  return <section className="space-y-3 rounded-lg border p-4">
    <h3 className="font-semibold">Crédito de reparo no aluguel</h3>
    <p className="text-sm text-muted-foreground">Registre o valor pago pelo inquilino e autorizado para desconto. A taxa de administração continua sobre o aluguel calculado. Um crédito vigente por ocorrência; sem parcelamento ou transferência automática.</p>
    {credits.isPending ? <p>Carregando créditos…</p> : credits.isError ? <div role="alert"><p>{registryError(credits.error)}</p><Button variant="outline" onClick={() => credits.refetch()}>Tentar novamente</Button></div> : <>
      {!credits.data.rows.length && <p className="text-sm">Nenhum crédito registrado.</p>}
      {credits.data.rows.map((credit) => <article key={credit.id} className="space-y-2 rounded-lg border p-3 text-sm break-words">
        <p className="font-medium">{rentalMoney(credit.amount)} · {credit.month.slice(0, 7).split("-").reverse().join("/")} · {credit.status === "active" ? "Vigente" : "Cancelado"}</p>
        <p>Custo: {credit.debtor === "landlord" ? "Proprietário" : "Imobiliária"}</p>
        <p>{credit.reason}</p>
        <p className="text-xs text-muted-foreground">Registrado em {new Date(credit.created_at).toLocaleString("pt-BR")}</p>
        {credit.cancellation_reason && <p>Cancelamento: {credit.cancellation_reason}</p>}
        {credit.status === "active" && <Button size="sm" variant="outline" disabled={busy} onClick={() => setCancelId(credit.id)}>Cancelar crédito</Button>}
      </article>)}
      <div className="flex items-center gap-2"><Button variant="outline" disabled={!page || busy} onClick={() => setPage(page - 1)}>Anterior</Button><span>{page + 1}</span><Button variant="outline" disabled={busy || (page + 1) * 10 >= credits.data.count} onClick={() => setPage(page + 1)}>Próxima</Button></div>
    </>}
    {cancelId && <form className="space-y-2 rounded-lg border p-3" onSubmit={(e) => { e.preventDefault(); mutation.mutate({ kind: "cancel", data: new FormData(e.currentTarget) }); }}>
      <p className="text-sm">O crédito será retirado da prévia e preservado no histórico. Competências fechadas exigem revisão do fechamento antes do cancelamento.</p>
      <Label htmlFor="repair-cancel-reason">Motivo do cancelamento</Label><Input id="repair-cancel-reason" name="reason" required minLength={3} maxLength={1000} disabled={busy} />
      <Button disabled={busy}>Confirmar cancelamento</Button><Button type="button" variant="ghost" disabled={busy} onClick={() => setCancelId(null)}>Voltar</Button>
    </form>}
    {!eligible ? <p className="text-sm">Para lançar o crédito, conclua o reparo com orçamento aprovado e custo assumido pelo proprietário ou imobiliária.</p> : <form key={formKey} className="space-y-3" onSubmit={(e) => { e.preventDefault(); mutation.mutate({ kind: "create", data: new FormData(e.currentTarget) }); }}>
      <fieldset disabled={busy || credits.isPending || credits.isError} className="space-y-3">
        <p className="text-sm">Limite autorizado: {rentalMoney(row.estimated_cost || 0)}. O mês deve estar aberto e dentro da locação. Valores negativos no resultado mensal precisam de conferência.</p>
        <div><Label htmlFor="repair-month">Competência do desconto</Label><Input id="repair-month" name="month" type="month" required /></div>
        <div><Label htmlFor="repair-amount">Valor do crédito (R$)</Label><Input id="repair-amount" name="amount" type="number" step="0.01" min="0.01" max={row.estimated_cost || 0} required /></div>
        <div><Label htmlFor="repair-proof-search">Buscar comprovante por título</Label><Input id="repair-proof-search" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={160} /></div>
        <div><Label htmlFor="repair-proof">Comprovante privado</Label><select id="repair-proof" name="document" required className="flex h-10 w-full rounded-md border bg-background px-3 text-sm" disabled={busy || !proofs.data?.length || proofs.isFetching} defaultValue="">
          <option value="">Selecione um documento recebido</option>{proofs.data?.map((doc) => <option value={doc.id} key={doc.id}>{doc.title} · {doc.file_name}</option>)}
        </select><p className="text-xs text-muted-foreground">Até 30 comprovantes recentes. Use a busca para localizar outros documentos.</p></div>
        {proofs.isError && <p role="alert" className="text-sm">{registryError(proofs.error)}</p>}
        <div><Label htmlFor="repair-reason">Autorização e justificativa</Label><Input id="repair-reason" name="reason" minLength={3} maxLength={1000} required /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="paid" required />Confirmo que o inquilino pagou o reparo e que o desconto foi autorizado.</label>
        <Button disabled={busy || !proofs.data?.length || proofs.isFetching}>Registrar crédito</Button>
      </fieldset>
    </form>}
  </section>;
}
