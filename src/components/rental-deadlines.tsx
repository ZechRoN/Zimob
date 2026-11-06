import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { agendaDate } from '@/lib/occurrence-agenda';
import { contractDeadlineWindow, contractDaysRemaining } from '@/lib/rental-deadlines';
import { registryError } from '@/lib/people-property';
import { rentalMoney, type RentalContract } from '@/lib/rentals';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function RentalDeadlines({ companyId, onOpen }: { companyId: string; onOpen: (row: RentalContract) => void }) {
  const [filter, setFilter] = useState('upcoming');
  const [horizon,setHorizon]=useState<30|60|90>(30);
  const [today,setToday]=useState(agendaDate);
  useEffect(()=>{
    const update=()=>setToday(agendaDate());
    const timer=window.setInterval(update,60000);window.addEventListener('focus',update);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',update);};
  },[]);
  const [page, setPage] = useState(0);
  const [codeDraft, setCodeDraft] = useState(''), [code, setCode] = useState('');
  const until = contractDeadlineWindow(today,horizon);
  const q = useQuery({
    queryKey: ['rental-deadlines', companyId, today, filter, code, page,horizon],
    queryFn: async () => {
      let query = supabase.from('rental_contract').select('*', { count: 'exact' }).eq('company_id', companyId).eq('status', 'active');
      if (code) query = query.eq('code', code);
      query = filter === 'overdue' ? query.lt('end_date', today) : query.gte('end_date', today).lte('end_date', until);
      const { data, count, error } = await query.order('end_date').order('id').range(page * 20, page * 20 + 19);
      if (error) throw error;
      if (count == null) throw new Error('Não foi possível conferir o total de contratos. Tente novamente.');
      const rows = data as RentalContract[];
      if (!rows.length) return { rows, count, properties: new Map<string, string>(), people: new Map<string, string>() };
      const propertyIds = [...new Set(rows.map((row) => row.property_id))];
      const personIds = [...new Set(rows.flatMap((row) => [row.landlord_id, row.tenant_id]))];
      const [properties, people] = await Promise.all([
        supabase.from('property').select('id,title').eq('company_id', companyId).in('id', propertyIds),
        supabase.from('person').select('id,name').eq('company_id', companyId).in('id', personIds),
      ]);
      if (properties.error) throw properties.error;
      if (people.error) throw people.error;
      if (properties.data.length !== propertyIds.length || people.data.length !== personIds.length) throw new Error('Não foi possível conferir os participantes e imóveis dos contratos. Atualize novamente.');
      return { rows, count, properties: new Map(properties.data.map((row) => [row.id, row.title])), people: new Map(people.data.map((row) => [row.id, row.name])) };
    },
  });
  useEffect(() => {
    if (q.data) setPage((current) => Math.min(current, Math.max(0, Math.ceil(q.data.count / 20) - 1)));
  }, [q.data]);
  const dateBR = (date: string) => date.split('-').reverse().join('/');
  return <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg font-semibold">Vencimentos de contratos</h2><Button variant="outline" disabled={q.isFetching} onClick={() => q.refetch()}>Atualizar vencimentos</Button></div>
    <p className="text-sm text-muted-foreground">Término da vigência dos contratos ativos. Este acompanhamento não renova nem encerra contratos automaticamente e não indica atraso de aluguel.</p>
    <div className="flex flex-wrap gap-2" aria-label="Período de término">{([30,60,90] as const).map(days=><Button key={days} variant={filter==='upcoming'&&horizon===days?'default':'outline'} aria-pressed={filter==='upcoming'&&horizon===days} onClick={()=>{setHorizon(days);setFilter('upcoming');setPage(0);}}>Até {days} dias</Button>)}<Button variant={filter === 'overdue' ? 'default' : 'outline'} aria-pressed={filter === 'overdue'} onClick={() => { setFilter('overdue'); setPage(0); }}>Vigência vencida</Button></div>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setCode(codeDraft.trim()); setPage(0); }}>
      <div className="min-w-0 flex-1"><Label htmlFor="deadline-contract-code">Código completo do contrato</Label><Input id="deadline-contract-code" maxLength={100} value={codeDraft} onChange={(e) => setCodeDraft(e.target.value)} placeholder="Ex.: AP1369/1" /></div>
      <Button type="submit" variant="outline">Buscar contrato</Button>
      <Button type="button" variant="ghost" onClick={() => { setCodeDraft(''); setCode(''); setFilter('upcoming');setHorizon(30); setPage(0); }}>Limpar filtros</Button>
    </form>
    <p className="text-xs text-muted-foreground">Busca pelo código exato, respeitando maiúsculas e minúsculas, dentro do período selecionado. {code ? `Filtro aplicado: ${code}.` : 'Nenhum contrato específico selecionado.'}</p>
    <p className="text-xs text-muted-foreground">{filter === 'upcoming' ? `De ${dateBR(today)} a ${dateBR(until)}, incluindo as duas datas.` : `Término anterior a ${dateBR(today)}.`} Referência: horário de Fortaleza.</p>
    {q.isPending ? <p role="status">Carregando vencimentos…</p> : q.isError ? <div role="alert" className="space-y-2"><p>{registryError(q.error)}</p><Button variant="outline" onClick={() => q.refetch()}>Tentar novamente</Button></div> : <>
      <p className="text-sm">{q.data.count} contrato(s) encontrado(s).</p>
      {!q.data.rows.length && <p>Nenhum contrato ativo corresponde aos filtros selecionados.</p>}
      {q.data.rows.map((row) => <article key={row.id} className="space-y-3 rounded-lg border p-4"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-medium">{row.code}</h3><Badge variant={row.end_date < today ? 'destructive' : 'secondary'}>{row.end_date < today ? 'Vigência vencida' : row.end_date === today ? 'Termina hoje' : `Termina em ${contractDaysRemaining(today,row.end_date)} dia(s)`}</Badge></div><p className="break-words text-sm font-medium">{q.data.properties.get(row.property_id)}</p><p className="break-words text-sm">Locador: {q.data.people.get(row.landlord_id)} · Locatário: {q.data.people.get(row.tenant_id)}</p><p className="text-sm">Término {dateBR(row.end_date)} · Aluguel de origem {rentalMoney(row.rent)}</p><Button variant="outline" size="sm" onClick={() => onOpen(row)}>Consultar contrato</Button></article>)}
      <div className="flex items-center justify-end gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button><span className="text-sm">Página {page + 1}</span><Button variant="outline" disabled={(page + 1) * 20 >= q.data.count} onClick={() => setPage(page + 1)}>Próxima</Button></div>
    </>}
  </section>;
}

