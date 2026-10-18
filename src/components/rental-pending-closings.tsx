import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { agendaDate } from '@/lib/occurrence-agenda';
import { adjacentRentalMonth } from '@/lib/rental-month-navigation';
import { pendingClosingCsv } from '@/lib/rental-pending-export';
import { collectPendingPages } from '@/lib/rental-pending-collection';
import { type RentalContract, rentalMoney, RENTAL_STATUS } from '@/lib/rentals';
import { registryError } from '@/lib/people-property';
import { RentalPreview } from '@/components/rental-preview';
import { RentalParticipants } from '@/components/rental-participants';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

type PendingRow = RentalContract & { property_title:string|null; landlord_name:string|null; tenant_name:string|null };
export function RentalPendingClosings({ companyId }: { companyId:string }) {
 const [month,setMonth]=useState(agendaDate().slice(0,7)),[page,setPage]=useState(0);
 const [codeDraft,setCodeDraft]=useState(''),[code,setCode]=useState('');
 const [status,setStatus]=useState<''|'active'|'ended'>('');
 const [selection,setSelection]=useState<{contract:RentalContract;month:string}|null>(null);
 const valid=/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month);
 const previousMonth=adjacentRentalMonth(month,-1),nextMonth=adjacentRentalMonth(month,1);
 const changeMonth=(value:string)=>{setMonth(value);setPage(0);};
 const q=useQuery({queryKey:['rental-pending-closings',companyId,month,page,code,status],enabled:valid,queryFn:async()=>{
  const {data,error}=await supabase.rpc('zimob_pending_rental_closings',{input:{company_id:companyId,month,page,code,status}});
  if(error) throw error;
  const result=data as unknown as {count:number;rows:PendingRow[]};
  if(!result || !Number.isSafeInteger(result.count) || result.count<0 || !Array.isArray(result.rows)) throw new Error('Não foi possível conferir os fechamentos pendentes.');
  return result;
 }});
 useEffect(()=>{if(q.data)setPage(value=>Math.min(value,Math.max(0,Math.ceil(q.data.count/20)-1)));},[q.data]);
 const opening=useMutation({mutationFn:async(input:{id:string;month:string})=>{
  const {data,error}=await supabase.from('rental_contract').select('*').eq('company_id',companyId).eq('id',input.id).single();
  if(error)throw error;
  return {contract:data,month:input.month};
 },onSuccess:data=>setSelection(data),onError:e=>toast.error(registryError(e))});
 const exportPage=()=>{
  if(!valid||!q.data||q.isFetching||q.isError||!q.data.rows.length)return;
  const url=URL.createObjectURL(new Blob([pendingClosingCsv({month,page,code,status,...q.data})],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=`fechamentos-pendentes-${month}-pagina-${page+1}.csv`;
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const exportAll=useMutation({mutationFn:async(filters:{month:string;code:string;status:''|'active'|'ended'})=>{
  const result=await collectPendingPages<PendingRow>(async page=>{
   const {data,error}=await supabase.rpc('zimob_pending_rental_closings',{input:{company_id:companyId,...filters,page}});
   if(error)throw error;
   return data as unknown as {count:number;rows:PendingRow[]};
  });
  return {...filters,...result};
 },onSuccess:result=>{
  const url=URL.createObjectURL(new Blob([pendingClosingCsv({...result,page:0,complete:true})],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=`fechamentos-pendentes-${result.month}-todos.csv`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast.success(`${result.count} contrato(s) exportado(s) da competência ${result.month}.`);
 },onError:error=>toast.error(registryError(error))});
 return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
  <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg font-semibold">Fechamentos pendentes</h2><Button variant="outline" disabled={!valid||q.isFetching} onClick={()=>q.refetch()}>Atualizar pendências</Button></div>
  <p className="text-sm text-muted-foreground">Contratos ativos ou encerrados com vigência na competência e sem fechamento aprovado. Revisões canceladas não removem a pendência. Esta lista não indica aluguel atrasado ou pagamento pendente.</p>
  <div className="space-y-2"><Label htmlFor="pending-closing-month">Competência das pendências</Label><Input id="pending-closing-month" type="month" min="1900-01" max="2199-12" className="max-w-xs" value={month} onChange={e=>changeMonth(e.target.value)} /><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!previousMonth} onClick={()=>previousMonth&&changeMonth(previousMonth)}>Mês anterior</Button><Button variant="outline" onClick={()=>changeMonth(agendaDate().slice(0,7))}>Mês atual</Button><Button variant="outline" disabled={!nextMonth} onClick={()=>nextMonth&&changeMonth(nextMonth)}>Mês seguinte</Button></div></div>
  <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();setCode(codeDraft.trim());setPage(0);}}><div className="space-y-2"><Label htmlFor="pending-contract-code">Código completo do contrato</Label><Input id="pending-contract-code" value={codeDraft} onChange={e=>setCodeDraft(e.target.value)} placeholder="Ex.: CT-001" /></div><Button type="submit">Buscar contrato</Button><Button type="button" variant="outline" onClick={()=>{setCodeDraft('');setCode('');setPage(0);}}>Limpar busca</Button></form>
  {code&&<p className="text-sm break-words">Busca aplicada: {code}</p>}
  <div className="space-y-2"><Label htmlFor="pending-contract-status">Situação dos contratos pendentes</Label><select id="pending-contract-status" className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 text-sm" value={status} onChange={e=>{setStatus(e.target.value as ''|'active'|'ended');setPage(0);}}><option value="">Ativos e encerrados</option><option value="active">Somente ativos</option><option value="ended">Somente encerrados</option></select><p className="text-sm text-muted-foreground">Situação atual do contrato. Encerrados aparecem apenas nos meses em que tiveram vigência.</p></div>
  {!valid?<p>Selecione uma competência válida.</p>:q.isPending?<p role="status">Conferindo pendências…</p>:q.isError?<div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={()=>q.refetch()}>Tentar novamente</Button></div>:<>
   <p className="text-sm">{q.data.count} contrato(s) sem fechamento aprovado nesta competência.</p>
   <div className="space-y-2"><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={q.isFetching||!q.data.rows.length} onClick={exportPage}>Exportar página para planilha</Button><Button variant="outline" disabled={q.isFetching||exportAll.isPending||!q.data.count} onClick={()=>exportAll.mutate({month,code,status})}>{exportAll.isPending?'Preparando todos os resultados…':'Exportar todos os resultados'}</Button></div><p className="text-sm text-muted-foreground">CSV da página (até 20 contratos) ou de todos os resultados filtrados (até 10.000). A exportação completa usa os filtros selecionados ao clicar. Os valores são aluguéis contratuais; confira a prévia mensal antes de aprovar.</p></div>
   {!q.data.rows.length&&<p>Nenhum contrato pendente corresponde à competência e à busca aplicada.</p>}
   {q.data.rows.map(row=><article key={row.id} className="space-y-2 rounded-lg border p-4 text-sm"><h3 className="font-semibold break-words">{row.code} · {RENTAL_STATUS[row.status]}</h3><p className="break-words">{row.property_title||'Imóvel não disponível'}</p><p className="break-words">Locador: {row.landlord_name||'Cadastro não disponível'} · Locatário: {row.tenant_name||'Cadastro não disponível'}</p><p>Aluguel contratual: {rentalMoney(row.rent)}. Confira o cálculo da competência antes de aprovar.</p><Button variant="outline" disabled={opening.isPending} onClick={()=>opening.mutate({id:row.id,month})}>{opening.isPending?'Abrindo conferência…':'Conferir competência'}</Button></article>)}
   <div className="flex justify-end gap-2"><Button variant="outline" disabled={!page} onClick={()=>setPage(page-1)}>Anterior</Button><span className="text-sm">Página {page+1}</span><Button variant="outline" disabled={(page+1)*20>=q.data.count} onClick={()=>setPage(page+1)}>Próxima</Button></div>
  </>}
  <Dialog open={!!selection} onOpenChange={open=>{if(!open){setSelection(null);q.refetch();}}}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>Conferir contrato {selection?.contract.code}</DialogTitle><DialogDescription>Confira itens e valores antes de aprovar o fechamento mensal.</DialogDescription></DialogHeader>{selection&&<div className="space-y-5"><RentalParticipants contract={selection.contract}/><RentalPreview key={selection.contract.id+selection.month} contract={selection.contract} initialMonth={selection.month}/></div>}</DialogContent></Dialog>
 </section>;
}
