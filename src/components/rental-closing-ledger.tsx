import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { agendaDate } from "@/lib/occurrence-agenda";
import { registryError } from "@/lib/people-property";
import { rentalMoney, RENTAL_PARTIES, type RentalClosing } from "@/lib/rentals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RentalCash } from "@/components/rental-cash";
import { RentalStatementDownload } from "@/components/rental-statement-download";

export function RentalClosingLedger({
  companyId,
  transfers = false,
}: {
  companyId: string;
  transfers?: boolean;
}) {
  const title = transfers ? "Repasses aos proprietários" : "Fechamentos mensais";
  const [month, setMonth] = useState(() => agendaDate().slice(0, 7));
  const [status, setStatus] = useState("closed");
  const [page, setPage] = useState(0);
  const [codeDraft, setCodeDraft] = useState("");
  const [code, setCode] = useState("");
  const valid = /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month);
  const q = useQuery({
    queryKey: ["rental-closing-ledger", companyId, month, status, code, page, transfers],
    enabled: valid,
    queryFn: async () => {
      let query = supabase.from("rental_closing").select("*", { count: "exact" })
        .eq("company_id", companyId).eq("month", month + "-01");
      if (transfers) query = query.gt("snapshot->preview->owner_total", 0);
      if (status) query = query.eq("status", status as RentalClosing["status"]);
      if (code) query = query.eq("snapshot->contract->>code", code);
      const { data, count, error } = await query.order("closed_at", { ascending: false }).order("id").range(page * 20, page * 20 + 19);
      if (error) throw error;
      if (count == null) throw new Error("Não foi possível conferir o total de fechamentos. Atualize novamente.");
      const rows = data as unknown as RentalClosing[];
      const propertyIds = [...new Set(rows.map((row) => row.snapshot.property.id))];
      const addresses = new Map<string, string>();
      if (transfers && propertyIds.length) {
        const properties = await supabase.from("property").select("id,address,city,state")
          .eq("company_id", companyId).in("id", propertyIds);
        if (properties.error) throw properties.error;
        for (const property of properties.data) {
          const address = property.address;
          const fields = address && typeof address === "object" && !Array.isArray(address) ? address : {};
          addresses.set(property.id, [
            fields.street ?? fields.logradouro,
            fields.number ?? fields.numero,
            fields.complement ?? fields.complemento,
            property.city,
            property.state,
          ].filter((field) => typeof field === "string" || typeof field === "number").join(", "));
        }
      }
      return { rows, count, addresses };
    },
  });
  useEffect(() => {
    if (q.data && page > Math.max(0, Math.ceil(q.data.count / 20) - 1)) setPage(Math.max(0, Math.ceil(q.data.count / 20) - 1));
  }, [q.data, page]);
  const timestamp = (value: string) => new Date(value).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" });
  return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{title}</h2><Button variant="outline" disabled={!valid || q.isFetching} onClick={() => q.refetch()}>Atualizar lista</Button></div>
    <p className="text-sm text-muted-foreground">{transfers ? "Confira o recebimento e registre os repasses feitos manualmente ao proprietário." : "Valores preservados no fechamento de cada contrato. Aprovação não comprova pagamento ou repasse."}</p>
    <div className="flex flex-wrap items-end gap-3">
      <div><Label htmlFor="ledger-month">Competência dos fechamentos</Label><Input id="ledger-month" type="month" min="1900-01" max="2199-12" value={month} onChange={(e) => { setMonth(e.target.value); setPage(0); }} /></div>
      {!transfers && <div><Label htmlFor="ledger-status">Situação do fechamento</Label><select id="ledger-status" className="block h-10 rounded-md border bg-background px-3 text-sm" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}><option value="closed">Aprovados</option><option value="cancelled">Cancelados</option><option value="">Todas as revisões</option></select></div>}
    </div>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setCode(codeDraft.trim()); setPage(0); }}>
      <div className="min-w-0 flex-1"><Label htmlFor="ledger-code">Código completo do contrato</Label><Input id="ledger-code" maxLength={100} value={codeDraft} onChange={(e) => setCodeDraft(e.target.value)} placeholder="Ex.: AP1369/1" /></div>
      <Button type="submit" variant="outline" disabled={!valid}>Buscar contrato</Button>
      <Button type="button" variant="ghost" onClick={() => { setCodeDraft(""); setCode(""); setMonth(agendaDate().slice(0, 7)); setStatus("closed"); setPage(0); }}>Limpar filtros</Button>
    </form>
    <p className="text-xs text-muted-foreground">Busca pelo código exato preservado no fechamento, respeitando maiúsculas e minúsculas. {code ? `Filtro aplicado: ${code}.` : "Nenhum contrato específico selecionado."}</p>
    {!valid ? <p>Selecione uma competência válida.</p> : q.isPending ? <p>Carregando fechamentos…</p> : q.isError ? <div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={() => q.refetch()}>Tentar novamente</Button></div> : <>
      <p className="text-sm">{q.data.count} fechamento(s) encontrado(s). Cada revisão é um registro; um contrato pode ter revisões canceladas.</p>
      {!q.data.rows.length && <p className="rounded-lg border p-4 text-sm">Nenhum fechamento corresponde à competência e situação selecionadas.</p>}
      {q.data.rows.map((row) => {
        const s = row.snapshot, p = s.preview;
        return <article key={row.id} className="space-y-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-medium break-words">Contrato {s.contract.code} · Revisão {row.revision}</h3><Badge variant={row.status === "cancelled" ? "destructive" : "secondary"}>{row.status === "closed" ? "Aprovado" : "Cancelado"}</Badge></div>
          <p className="text-sm break-words">{s.property.title} · Locador: {s.landlord.name} · Locatário: {s.tenant.name}</p>
          {transfers && q.data.addresses.get(s.property.id) && (
            <p className="text-sm break-words">{q.data.addresses.get(s.property.id)}</p>
          )}
          <p className="text-xs text-muted-foreground">Aprovado em {timestamp(row.closed_at)} · horário de Fortaleza · Vencimento {p.due_date.split("-").reverse().join("/")}</p>
          <div className="grid gap-2 sm:grid-cols-3">{[["Locatário a pagar", p.tenant_total], ["Repasse estimado", p.owner_total], ["Saldo da imobiliária", p.agency_total]].map(([label, amount]) => <div key={label} className="rounded-md bg-muted/40 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold">{rentalMoney(Number(amount))}</p></div>)}</div>
          {row.status === "cancelled" && <p className="whitespace-pre-wrap break-words text-sm text-destructive">Cancelado{row.cancelled_at ? ` em ${timestamp(row.cancelled_at)}` : ""}: {row.cancellation_reason}</p>}
          <details className="rounded-md border p-3"><summary className="cursor-pointer text-sm font-medium">Consultar itens da revisão {row.revision}</summary><div className="mt-3 space-y-2">{p.lines.map((line, i) => <div key={i} className="rounded-md bg-muted/40 p-3 text-sm"><p className="font-medium break-words">{line.title} · {rentalMoney(line.amount)}</p><p>{RENTAL_PARTIES[line.debtor]} → {RENTAL_PARTIES[line.creditor]}</p><p className="break-words text-muted-foreground">{line.basis}</p></div>)}<p className="break-all text-xs text-muted-foreground">Registro: {row.id}</p></div></details>
          {transfers && <RentalCash closing={row} initialKind="transfer" />}
          <RentalStatementDownload closing={row} />
          <p className="text-xs text-muted-foreground">O download confere a situação atual desta revisão. Abra o arquivo no navegador para imprimir ou salvar em PDF.</p>
        </article>;
      })}
      <div className="flex items-center justify-end gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button><span className="text-sm">Página {page + 1}</span><Button variant="outline" disabled={(page + 1) * 20 >= q.data.count} onClick={() => setPage(page + 1)}>Próxima</Button></div>
    </>}
  </section>;
}
