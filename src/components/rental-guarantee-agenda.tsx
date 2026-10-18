import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { agendaDate } from '@/lib/occurrence-agenda';
import { contractDeadlineWindow,contractDaysRemaining } from '@/lib/rental-deadlines';
import { GUARANTEE_KINDS, type RentalGuaranteeAlert } from '@/lib/rental-guarantees';
import { registryError } from '@/lib/people-property';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function RentalGuaranteeAgenda({ companyId, opening, onOpen }: { companyId: string; opening: boolean; onOpen: (row: RentalGuaranteeAlert) => void }) {
  const [filter, setFilter] = useState('overdue'), [page, setPage] = useState(0);
  const [horizon,setHorizon]=useState<30|60|90>(30);
  const [today,setToday]=useState(agendaDate);
  useEffect(()=>{
    const update=()=>setToday(agendaDate());
    const timer=window.setInterval(update,60000);window.addEventListener('focus',update);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',update);};
  },[]);
  const [codeDraft, setCodeDraft] = useState(''), [code, setCode] = useState(''), [kind, setKind] = useState<keyof typeof GUARANTEE_KINDS | ''>('');
  const until = contractDeadlineWindow(today,horizon);
  const q = useQuery({
    queryKey: ['rental-guarantee-agenda', companyId, today, filter, code, kind, page,horizon],
    queryFn: async () => {
      let query = supabase.from(filter==='missing'?'rental_guarantee_missing':'rental_guarantee_current').select('*', { count: 'exact' }).eq('company_id', companyId);
      if (code) query = query.eq('contract_code', code);
      if (kind&&filter!=='missing') query = query.eq('kind', kind);
      if (filter === 'overdue') query = query.lt('expires_on', today);
      else if (filter === 'upcoming') query = query.gte('expires_on', today).lte('expires_on', until);
      else if(filter==='undated') query = query.is('expires_on', null);
      const { data, count, error } = await query.order('expires_on', { ascending: true, nullsFirst: false }).order('contract_id').range(page * 20, page * 20 + 19);
      if (error) throw error;
      if (count == null) throw new Error('Não foi possível conferir o total de garantias. Tente novamente.');
      return { rows: data, count };
    },
  });
  useEffect(() => { if (q.data) setPage((value) => Math.min(value, Math.max(0, Math.ceil(q.data.count / 20) - 1))); }, [q.data]);
  const dateBR = (date: string) => date.split('-').reverse().join('/');
  return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap justify-between gap-2"><h2 className="text-lg font-semibold">Validade das garantias</h2><Button variant="outline" disabled={q.isFetching} onClick={() => q.refetch()}>Atualizar garantias</Button></div>
    <p className="text-sm text-muted-foreground">Acompanhamento da última garantia informada de contratos ativos. A visão Sem garantia informada identifica contratos sem cadastro ou cuja última revisão informa ausência de garantia. Contratos encerrados e rascunhos ficam fora. Esta consulta não confirma cobertura ou validade jurídica.</p>
    <Button variant={filter==='missing'?'default':'outline'} aria-pressed={filter==='missing'} onClick={()=>{setFilter('missing');setKind('');setPage(0);}}>Sem garantia informada</Button>
    <div className="flex flex-wrap gap-2" aria-label="Período das garantias"><Button variant={filter==='overdue'?'default':'outline'} aria-pressed={filter==='overdue'} onClick={()=>{setFilter('overdue');setPage(0);}}>Validade vencida</Button>{([30,60,90] as const).map(days=><Button key={days} variant={filter==='upcoming'&&horizon===days?'default':'outline'} aria-pressed={filter==='upcoming'&&horizon===days} onClick={()=>{setHorizon(days);setFilter('upcoming');setPage(0);}}>Até {days} dias</Button>)}<Button variant={filter==='undated'?'default':'outline'} aria-pressed={filter==='undated'} onClick={()=>{setFilter('undated');setPage(0);}}>Sem validade cadastrada</Button></div>
    <div><Label htmlFor="guarantee-agenda-kind">Tipo de garantia</Label><select id="guarantee-agenda-kind" disabled={filter === 'missing'} className="block h-10 rounded-md border bg-background px-3 text-sm" value={kind} onChange={(e) => { const value = e.target.value; if (value === '' || value === 'guarantor' || value === 'insurance' || value === 'deposit' || value === 'other') setKind(value); setPage(0); }}><option value="">Todos os tipos</option>{Object.entries(GUARANTEE_KINDS).filter(([value]) => value !== 'none').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setCode(codeDraft.trim()); setPage(0); }}>
      <div className="min-w-0 flex-1"><Label htmlFor="guarantee-agenda-code">Código completo do contrato</Label><Input id="guarantee-agenda-code" maxLength={100} value={codeDraft} onChange={(e) => setCodeDraft(e.target.value)} placeholder="Ex.: AP1369/1" /></div>
      <Button type="submit" variant="outline">Buscar contrato</Button>
      <Button type="button" variant="ghost" onClick={() => { setCodeDraft(''); setCode(''); setKind(''); setFilter('overdue');setHorizon(30); setPage(0); }}>Limpar filtros</Button>
    </form>
    <p className="text-xs text-muted-foreground">Busca pelo código exato, respeitando maiúsculas e minúsculas, dentro do tipo e período selecionados. {code ? `Filtro aplicado: ${code}.` : 'Nenhum contrato específico selecionado.'}</p>
    <p className="text-xs text-muted-foreground">{filter === 'missing' ? 'Contratos ativos sem garantia informada no cadastro.' : filter === 'overdue' ? `Validade anterior a ${dateBR(today)}.` : filter === 'upcoming' ? `De ${dateBR(today)} a ${dateBR(until)}, incluindo ambas as datas.` : 'Garantias informadas cujo último registro não possui validade.'} Referência: horário de Fortaleza.</p>
    {q.isPending ? <p role="status">Carregando garantias…</p> : q.isError ? <div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={() => q.refetch()}>Tentar novamente</Button></div> : <>
      <p className="text-sm">{q.data.count} garantia(s) encontrada(s).</p>
      {!q.data.rows.length && <p>Nenhuma garantia corresponde ao filtro selecionado.</p>}
      {q.data.rows.map((row) => <article key={row.id} className="space-y-2 rounded-lg border p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-semibold">Contrato {row.contract_code}</h3><Badge variant={filter === 'overdue' ? 'destructive' : 'secondary'}>{filter === 'missing' ? 'Sem garantia informada' : row.expires_on === today ? 'Vence hoje' : filter === 'overdue' ? 'Validade vencida' : filter === 'upcoming' ? 'Próxima do vencimento' : 'Data não informada'}</Badge></div>
        <p className="break-words">{row.property_title || 'Imóvel não disponível nesta consulta'}</p>
        <p className="break-words">Locador: {row.landlord_name || 'Cadastro não disponível'} · Locatário: {row.tenant_name || 'Cadastro não disponível'}</p>
        <p className="break-words">{GUARANTEE_KINDS[row.kind]}{row.party_name ? ` · ${row.party_name}` : ''} · {row.revision ? `Revisão ${row.revision}` : 'Nenhuma revisão cadastrada'}</p>
        {row.reference && <p className="break-words">Referência: {row.reference}</p>}
        <p>Validade: {row.expires_on ? dateBR(row.expires_on) : 'Não cadastrada'}</p>
        {row.expires_on&&row.expires_on>today&&<p className="font-medium">Vence em {contractDaysRemaining(today,row.expires_on)} dia(s).</p>}
        <Button variant="outline" size="sm" disabled={opening} onClick={() => onOpen(row)}>{opening ? 'Conferindo contrato…' : 'Consultar contrato'}</Button>
      </article>)}
      <div className="flex justify-end gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button><span className="text-sm">Página {page + 1}</span><Button variant="outline" disabled={(page + 1) * 20 >= q.data.count} onClick={() => setPage(page + 1)}>Próxima</Button></div>
    </>}
  </section>;
}

