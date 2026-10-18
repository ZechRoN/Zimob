import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { collectPendingPages } from "@/lib/rental-pending-collection";
import { supabase } from "@/integrations/supabase/client";
import { registryError } from "@/lib/people-property";
import { agendaDate, agendaNextWeek, occurrenceDeadline, occurrenceReturnLabel } from "@/lib/occurrence-agenda";
import { summarizeChecklists } from "@/lib/checklist-summary";
import { validOccurrencePeriod } from "@/lib/occurrence-period";
import { occurrencePageCsv } from "@/lib/occurrence-export";
import { OCCURRENCE_STATUS, OCCURRENCE_PRIORITY, OCCURRENCE_CATEGORY, type RentalOccurrence } from "@/lib/rental-occurrences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const deadlineLabels = { overdue: "Retorno atrasado", today: "Retorno hoje", next_week: "Retornos nos próximos 7 dias", future: "Retorno futuro", unscheduled: "Sem retorno definido", completed: "Concluída" };
const orderLabels={return:"Próximo retorno",newest:"Cadastro mais recente",oldest:"Cadastro mais antigo"};
const selectStyle = "h-10 rounded-md border bg-background px-3 text-sm";

export function OccurrenceAgenda({ companyId, onOpen, opening }: {
  companyId: string;
  onOpen: (row: RentalOccurrence) => void;
  opening: boolean;
}) {
  const [today, setToday] = useState(agendaDate);
  const nextWeek = agendaNextWeek(today);
  useEffect(() => {
    const update = () => setToday(agendaDate());
    const timer = window.setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, []);
  const [deadline, setDeadline] = useState("pending");
  const [periodStart,setPeriodStart]=useState(today),[periodEnd,setPeriodEnd]=useState(nextWeek);
  const periodValid=deadline!=="period"||validOccurrencePeriod(periodStart,periodEnd);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [responsible, setResponsible] = useState("");
  const [contractCode, setContractCode] = useState("");
  const [page, setPage] = useState(0);
  const [sort,setSort]=useState<keyof typeof orderLabels>("return");
  const stats = useQuery({
    queryKey: ["occurrence-agenda", companyId, "stats", today],
    queryFn: async () => {
      const {data,error}=await supabase.rpc('zimob_occurrence_metrics',{input:{company_id:companyId,today}});
      if(error)throw error;
      if(!Array.isArray(data)||data.length!==10||data.some(value=>typeof value!=='number'||!Number.isSafeInteger(value)||value<0))throw new Error("Não foi possível conferir os totais da central. Tente novamente.");
      return data as number[];
    },
  });
  const fetchList = async (requestedPage:number) => {
      let query = supabase.from("rental_occurrence").select("*", { count: "exact" }).eq("company_id", companyId);
      if (contractCode.trim()) {
        const contract = await supabase.from("rental_contract").select("id").eq("company_id", companyId).eq("code", contractCode.trim()).maybeSingle();
        if (contract.error) throw contract.error;
        if (!contract.data) return { rows: [], count: 0, contracts: new Map<string, string>() };
        query = query.eq("contract_id", contract.data.id);
      }
      if (deadline !== "all") query = query.neq("status", "completed");
      if (deadline === "overdue") query = query.lt("due_date", today);
      if (deadline === "today") query = query.eq("due_date", today);
      if (deadline === "next_week") query = query.gt("due_date", today).lte("due_date", nextWeek);
      if (deadline === "future") query = query.gt("due_date", today);
      if (deadline === "unscheduled") query = query.is("due_date", null);
      if (deadline === "period") query=query.gte("due_date",periodStart).lte("due_date",periodEnd);
      if (status) query = query.eq("status", status as RentalOccurrence["status"]);
      if (priority) query = query.eq("priority", priority as RentalOccurrence["priority"]);
      if (category) query = query.eq("category", category as RentalOccurrence["category"]);
      const term = (value: string) => value.trim().replace(/[%_]/g, "").slice(0, 160);
      if (term(search)) query = query.ilike("title", `%${term(search)}%`);
      if (term(responsible)) query = query.ilike("responsible", `%${term(responsible)}%`);
      const ordered=sort==="return"?query.order("due_date",{ascending:true,nullsFirst:false}).order("created_at",{ascending:false}):query.order("created_at",{ascending:sort==="oldest"});
      const {data,count,error}=await ordered.order("id").range(requestedPage*15,requestedPage*15+14);
      if (error) throw error;
      if(count==null)throw new Error("Não foi possível conferir o total de ocorrências. Tente novamente.");
      const ids = [...new Set(data.map((row) => row.contract_id))];
      const contracts = ids.length ? await supabase.from("rental_contract").select("id,code").eq("company_id", companyId).in("id", ids) : { data: [], error: null };
      if (contracts.error) throw contracts.error;
      return { rows: data, count, contracts: new Map(contracts.data!.map((c) => [c.id, c.code])) };
    };
  const q = useQuery({
    queryKey: ["occurrence-agenda", companyId, "list", today, deadline, status, priority, category, search, responsible, contractCode, page,periodStart,periodEnd,sort],
    enabled:periodValid,
    queryFn:()=>fetchList(page),
  });
  const occurrenceIds = q.data?.rows.map((row) => row.id) || [];
  const checklists = useQuery({
    queryKey: ["occurrence-agenda-checklists", companyId, occurrenceIds],
    enabled: periodValid && occurrenceIds.length > 0,
    queryFn: async () => {
      // Fifteen occurrences per page, each capped at fifty active tasks by the server.
      const { data, error, count } = await supabase.from("rental_occurrence_task")
        .select("occurrence_id,title,done,archived", { count: "exact" })
        .eq("company_id", companyId).in("occurrence_id", occurrenceIds).eq("archived", false)
        .order("created_at").order("id").range(0, 749);
      if (error) throw error;
      if (count == null || count !== data.length) throw new Error("Não foi possível conferir todos os checklists. Atualize novamente.");
      return summarizeChecklists(occurrenceIds, data);
    },
  });
  useEffect(() => {
    if (q.data && page > Math.max(0, Math.ceil(q.data.count / 15) - 1)) {
      setPage(Math.max(0, Math.ceil(q.data.count / 15) - 1));
    }
  }, [q.data, page]);
  const change = (setter: (value: string) => void, value: string) => { setter(value); setPage(0); };
  const clearFilters = () => { setDeadline("pending"); setStatus(""); setPriority(""); setCategory(""); setSearch(""); setResponsible(""); setContractCode(""); setSort("return"); setPage(0); };
  const downloadRows=(result:Awaited<ReturnType<typeof fetchList>>,complete=false)=>{

    const csv=occurrencePageCsv({today,page,complete,count:result.count,filters:{Ordenação:orderLabels[sort],Prazo:deadline==='period'?'Período personalizado':deadline==='pending'?'Em andamento':deadline==='all'?'Todos, incluindo concluídos':deadlineLabels[deadline as keyof typeof deadlineLabels],Situação:status?OCCURRENCE_STATUS[status as RentalOccurrence['status']]:'Todas',Urgência:priority?OCCURRENCE_PRIORITY[priority as RentalOccurrence['priority']]:'Todas',Tipo:category?OCCURRENCE_CATEGORY[category as RentalOccurrence['category']]:'Todos',Título:search,Responsável:responsible,Contrato:contractCode,...(deadline==='period'?{Início:periodStart,Fim:periodEnd}:{})},rows:result.rows.map(row=>({id:row.id,contract:result.contracts.get(row.contract_id)||'Indisponível',title:row.title,category:OCCURRENCE_CATEGORY[row.category],priority:OCCURRENCE_PRIORITY[row.priority],status:OCCURRENCE_STATUS[row.status],responsible:row.responsible,dueDate:row.due_date}))});
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`ocorrencias-${today}-${complete?'todos':`pagina-${page+1}`}.csv`;
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const exportPage=()=>{if(periodValid&&q.data&&!q.isFetching&&!q.isError&&q.data.rows.length)downloadRows(q.data);};
  const exportAll=useMutation({mutationFn:async()=>{
    const contracts=new Map<string,string>();
    const result=await collectPendingPages<RentalOccurrence>(async requestedPage=>{
      const data=await fetchList(requestedPage);
      data.contracts.forEach((code,id)=>contracts.set(id,code));
      return data;
    },15);
    downloadRows({...result,contracts},true);
    return result.count;
  },onSuccess:count=>toast.success(`${count} ocorrência(s) exportada(s).`),onError:error=>toast.error(registryError(error))});
  return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Central de ocorrências</h2><Button variant="outline" disabled={!periodValid || q.isFetching || stats.isFetching || checklists.isFetching} onClick={() => { q.refetch(); stats.refetch(); if (occurrenceIds.length) checklists.refetch(); }}>Atualizar central</Button></div>
    <p className="text-sm text-muted-foreground">Atendimentos de todos os contratos da imobiliária. Ordenação: {orderLabels[sort].toLowerCase()}. Referência: {today.split("-").reverse().join("/")} · horário de Fortaleza.</p>
    {stats.isPending ? <p>Carregando indicadores…</p> : stats.isError ? <div role="alert"><p>{registryError(stats.error)}</p><Button variant="outline" onClick={() => stats.refetch()}>Recarregar indicadores</Button></div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {[{ title: "Em andamento", filter: "pending", priority: "",status:"" }, { title: "Retornos atrasados", filter: "overdue", priority: "",status:"" }, { title: "Retornos de hoje", filter: "today", priority: "",status:"" }, { title: "Urgentes em andamento", filter: "pending", priority: "urgent",status:"" }, { title: "Sem data de retorno", filter: "unscheduled", priority: "",status:"" }, { title: "Retornos nos próximos 7 dias", filter: "next_week", priority: "",status:"" },{title:"Aguardando proprietário",filter:"pending",priority:"",status:"waiting_owner"},{title:"Aguardando orçamento",filter:"pending",priority:"",status:"waiting_quote"},{title:"Serviços agendados",filter:"pending",priority:"",status:"scheduled"},{title:"Serviços em execução",filter:"pending",priority:"",status:"working"}].map((item, i) => <Button key={item.title} variant="outline" className="h-auto flex-col items-start gap-1 p-4" onClick={() => { clearFilters(); setDeadline(item.filter); setPriority(item.priority);setStatus(item.status); }}><span className="text-sm">{item.title}</span><span className="text-2xl font-semibold">{stats.data[i]}</span></Button>)}
    </div>}
    <p className="text-xs text-muted-foreground">Os indicadores consideram toda a carteira; os filtros abaixo afetam a lista.</p>
    {deadline === "next_week" && <p className="text-sm text-muted-foreground">Retornos após {today.split("-").reverse().join("/")} até {nextWeek.split("-").reverse().join("/")}, incluindo o último dia. Atendimentos concluídos ficam fora desta fila.</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <select aria-label="Ordenar ocorrências" className={selectStyle} value={sort} onChange={e=>{setSort(e.target.value as keyof typeof orderLabels);setPage(0);}}>{Object.entries(orderLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
      <Input aria-label="Buscar ocorrência por título" placeholder="Buscar por título" value={search} maxLength={160} onChange={(e) => change(setSearch, e.target.value)} />
      <Input aria-label="Filtrar responsável pelo atendimento" placeholder="Responsável pelo atendimento" value={responsible} maxLength={160} onChange={(e) => change(setResponsible, e.target.value)} />
      <Input aria-label="Filtrar pelo código exato do contrato" placeholder="Código exato do contrato" value={contractCode} maxLength={160} onChange={(e) => change(setContractCode, e.target.value)} />
      <select aria-label="Prazo do retorno" className={selectStyle} value={deadline} onChange={(e) => change(setDeadline, e.target.value)}><option value="pending">Em andamento</option><option value="all">Todos, incluindo concluídos</option><option value="period">Período personalizado</option>{Object.entries(deadlineLabels).filter(([key]) => key !== "completed").map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select>
      <select aria-label="Situação da ocorrência" className={selectStyle} value={status} onChange={(e) => { change(setStatus, e.target.value); if (e.target.value === "completed") setDeadline("all"); }}><option value="">Todas as situações</option>{Object.entries(OCCURRENCE_STATUS).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select>
      <select aria-label="Urgência da ocorrência" className={selectStyle} value={priority} onChange={(e) => change(setPriority, e.target.value)}><option value="">Todas as urgências</option>{Object.entries(OCCURRENCE_PRIORITY).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select>
      <select aria-label="Tipo de ocorrência" className={selectStyle} value={category} onChange={(e) => change(setCategory, e.target.value)}><option value="">Todos os tipos</option>{Object.entries(OCCURRENCE_CATEGORY).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select>
    </div>
    {deadline==="period"&&<div className="space-y-2"><div className="flex flex-wrap gap-3"><label className="text-sm">Retorno a partir de<Input type="date" min="1900-01-01" max="2199-12-31" value={periodStart} onChange={e=>change(setPeriodStart,e.target.value)}/></label><label className="text-sm">Retorno até<Input type="date" min="1900-01-01" max="2199-12-31" value={periodEnd} onChange={e=>change(setPeriodEnd,e.target.value)}/></label></div><p className="text-sm text-muted-foreground">As duas datas estão incluídas. Atendimentos concluídos e sem data de retorno ficam fora do período.</p></div>}
    <div className="flex flex-wrap items-center gap-3"><Button variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button><p className="text-xs text-muted-foreground">O código do contrato deve ser informado por completo, como cadastrado. Limpar filtros volta aos atendimentos em andamento, ordenados pelo próximo retorno.</p></div>
    {!periodValid?<p role="alert">Informe duas datas válidas, com o início anterior ou igual ao fim.</p>:q.isPending ? <p>Carregando atendimentos…</p> : q.isError ? <div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={() => q.refetch()}>Tentar novamente</Button></div> : <>
      <p className="text-sm">{q.data.count} ocorrência(s) encontrada(s)</p>
      <div className="flex flex-wrap items-center gap-3"><Button variant="outline" disabled={q.isFetching||!q.data.rows.length} onClick={exportPage}>Exportar página para planilha</Button><Button variant="outline" disabled={q.isFetching||exportAll.isPending||!q.data.rows.length} onClick={()=>exportAll.mutate()}>{exportAll.isPending?'Preparando planilha…':'Exportar todos os resultados'}</Button><p className="text-xs text-muted-foreground">Escolha a página exibida ou todos os resultados, até 10.000 ocorrências. A exportação completa usa os filtros do momento do clique. Documentos, mensagens e histórico ficam fora da planilha.</p></div>
      {!q.data.rows.length && <p className="rounded-lg border p-4 text-sm">Nenhuma ocorrência corresponde aos filtros.</p>}
      {q.data.rows.map((row) => {
        const due = occurrenceDeadline(row, today);
        return <article key={row.id} className="space-y-2 rounded-lg border p-4">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-medium break-words">{row.title}</h3><Badge variant={row.priority === "urgent" ? "destructive" : "secondary"}>{OCCURRENCE_PRIORITY[row.priority]}</Badge><Badge variant="outline">{OCCURRENCE_STATUS[row.status]}</Badge></div>
          <p className="text-sm break-words">Contrato {q.data.contracts.get(row.contract_id) || "indisponível"} · {OCCURRENCE_CATEGORY[row.category]} · Responsável: {row.responsible}</p>
          <p className={`text-sm ${due === "overdue" ? "font-medium text-destructive" : "text-muted-foreground"}`}>{occurrenceReturnLabel(row,today)}{row.due_date && ` · ${row.due_date.split("-").reverse().join("/")}`}</p>
          {checklists.isPending ? <p className="text-sm text-muted-foreground">Conferindo checklist…</p> : checklists.isError ? <div role="alert" className="space-y-2 rounded-md border p-3 text-sm"><p>Checklist indisponível: {registryError(checklists.error)}</p><Button variant="outline" size="sm" onClick={() => checklists.refetch()}>Recarregar checklists</Button></div> : (() => {
            const summary = checklists.data.get(row.id)!;
            return <div className="space-y-2 rounded-md bg-muted/40 p-3 text-sm">
              {!summary.total ? <p>Sem tarefas ativas no checklist</p> : <>
                <p className="font-medium">Checklist: {summary.done} de {summary.total} concluídas · {summary.pending ? `${summary.pending} pendente(s)` : "Todos os itens ativos concluídos"}</p>
                <div role="progressbar" aria-label={`Progresso das tarefas de ${row.title}`} aria-valuemin={0} aria-valuemax={summary.total} aria-valuenow={summary.done} className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{width:`${summary.percent}%`}} /></div>
                {!!summary.next.length && <><p className="text-xs text-muted-foreground">Próximas tarefas pendentes, por ordem de cadastro:</p><ul className="list-disc space-y-1 pl-5">{summary.next.map((title, index) => <li key={index} className="break-words">{title}</li>)}</ul>{summary.pending > 3 && <p className="text-xs text-muted-foreground">Mais {summary.pending - 3} tarefa(s) pendente(s). Abra o atendimento para consultar.</p>}</>}
              </>}
              <p className="text-xs text-muted-foreground">O checklist não altera a situação do atendimento.</p>
            </div>;
          })()}
          <Button variant="outline" size="sm" disabled={opening || !q.data.contracts.has(row.contract_id)} onClick={() => onOpen(row)}>Abrir atendimento</Button>
        </article>;
      })}
      <div className="flex items-center justify-end gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button><span className="text-sm">Página {page + 1}</span><Button variant="outline" disabled={(page + 1) * 15 >= q.data.count} onClick={() => setPage(page + 1)}>Próxima</Button></div>
    </>}
  </section>;
}





