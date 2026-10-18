import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { GUARANTEE_KINDS, type RentalGuarantee } from '@/lib/rental-guarantees';
import { agendaDate } from '@/lib/occurrence-agenda';
import { registryError } from '@/lib/people-property';
import { rentalMoney, type RentalContract } from '@/lib/rentals';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

export function RentalGuarantees({ contract }: { contract: RentalContract }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(0), [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<RentalGuarantee['kind']>('none');
  const [expected, setExpected] = useState(0);
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const key = ['rental-guarantees', contract.company_id, contract.id];
  const q = useQuery({
    queryKey: [...key, page],
    queryFn: async () => {
      const base = () => supabase.from('rental_guarantee').select('*', { count: 'exact' }).eq('company_id', contract.company_id).eq('contract_id', contract.id).order('revision', { ascending: false });
      const [history, latest] = await Promise.all([base().range(page * 10, page * 10 + 9), base().limit(1)]);
      if (history.error) throw history.error;
      if (latest.error) throw latest.error;
      if (history.count == null) throw new Error('Não foi possível conferir o histórico de garantias.');
      return { rows: history.data, count: history.count, latest: latest.data[0] as RentalGuarantee | undefined };
    },
  });
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const fd = new FormData(form), text = (name: string) => String(fd.get(name) || '').trim();
      const payload = { contract_id: contract.id, expected, kind, party_name: kind === 'none' ? null : text('party_name') || null,
        reference: kind === 'none' ? null : text('reference') || null, expires_on: kind === 'none' ? null : text('expires_on') || null,
        amount: kind === 'none' || !text('amount') ? null : Number(text('amount')), notes: text('notes'), reason: text('reason') };
      const payloadKey = JSON.stringify(payload);
      if (attempt.current?.key !== payloadKey) attempt.current = { key: payloadKey, id: crypto.randomUUID() };
      const { error } = await supabase.rpc('zimob_save_rental_guarantee', { input: { ...payload, id: attempt.current.id } });
      if (error) throw error;
    },
    onSuccess: () => { setEditing(false); setPage(0); attempt.current = null; toast.success('Registro de garantia salvo no histórico.'); },
    onError: (e) => toast.error(registryError(e)),
    onSettled: () => { qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: ['rental-guarantee-agenda', contract.company_id] }); },
  });
  const current = q.data?.latest;
  const renderRow = (row: RentalGuarantee) => <article key={row.id} className="space-y-2 rounded-lg border p-3 text-sm">
    <div className="flex flex-wrap gap-2"><strong>Revisão {row.revision} · {GUARANTEE_KINDS[row.kind]}</strong><Badge variant="secondary">{row.revision === current?.revision ? 'Registro atual' : 'Histórico'}</Badge></div>
    {row.party_name && <p className="break-words">Fiador / entidade informada: {row.party_name}</p>}
    {row.reference && <p className="break-words">Referência: {row.reference}</p>}
    {row.expires_on && <p>Validade informada: {row.expires_on.split('-').reverse().join('/')} <Badge variant={row.expires_on < agendaDate() ? 'destructive' : 'secondary'}>{row.expires_on < agendaDate() ? 'Validade vencida' : row.expires_on === agendaDate() ? 'Vence hoje' : 'Data futura'}</Badge></p>}
    {row.amount != null && <p>Valor informado: {rentalMoney(row.amount)}</p>}
    {row.notes && <p className="whitespace-pre-wrap break-words">{row.notes}</p>}
    <p className="whitespace-pre-wrap break-words">Justificativa: {row.reason}</p>
    <p className="text-xs text-muted-foreground">Registrado em {new Date(row.created_at).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' })} · horário de Fortaleza</p>
  </article>;
  return <section className="space-y-3 rounded-xl border p-4">
    <h3 className="font-semibold">Garantia da locação</h3>
    <p className="text-xs text-muted-foreground">Controle cadastral. Não confirma cobertura, validade jurídica ou depósito recebido. Alterações preservam as revisões anteriores e não mudam o cálculo do aluguel.</p>
    {q.isPending ? <p>Carregando garantias…</p> : q.isError ? <div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={() => q.refetch()}>Tentar novamente</Button></div> : <>
      {!current && <p className="text-sm">Nenhuma garantia cadastrada. Isso não confirma ausência de garantia no contrato assinado.</p>}
      {current && <div><p className="mb-2 text-xs text-muted-foreground">Último registro cadastrado</p>{renderRow(current)}</div>}
      {contract.status !== 'ended' && !editing && <Button variant="outline" size="sm" onClick={() => { setKind(current?.kind || 'none'); setExpected(current?.revision || 0); attempt.current = null; setEditing(true); }}>{current ? 'Atualizar registro de garantia' : 'Cadastrar garantia'}</Button>}
      {editing && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(e.currentTarget); }}><fieldset disabled={save.isPending} className="space-y-3">
        <div><Label htmlFor={'guarantee-kind-' + contract.id}>Tipo informado</Label><select id={'guarantee-kind-' + contract.id} className="block h-10 w-full rounded-md border bg-background px-3" value={kind} onChange={(e) => setKind(e.target.value as RentalGuarantee['kind'])}>{Object.entries(GUARANTEE_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        {kind !== 'none' && <>
          <div><Label>Nome do fiador ou entidade</Label><Input name="party_name" aria-label="Nome do fiador ou entidade" maxLength={200} required={kind === 'guarantor' || kind === 'insurance'} defaultValue={current?.party_name || ''} /></div>
          <div><Label>Referência / apólice</Label><Input name="reference" aria-label="Referência ou apólice" maxLength={100} defaultValue={current?.reference || ''} /></div>
          <div><Label>Validade informada</Label><Input name="expires_on" aria-label="Validade informada" type="date" min="1900-01-01" max="2199-12-31" defaultValue={current?.expires_on || ''} /></div>
          <div><Label>Valor informado (R$)</Label><Input name="amount" aria-label="Valor informado da garantia" type="number" step="0.01" min={kind === 'deposit' ? '0.01' : '0'} max="999999999999.99" required={kind === 'deposit'} defaultValue={current?.amount ?? ''} /></div>
        </>}
        <div><Label>Observações</Label><Textarea name="notes" aria-label="Observações da garantia" maxLength={2000} defaultValue={current?.notes || ''} /></div>
        <div><Label>Justificativa do registro</Label><Textarea name="reason" aria-label="Justificativa do registro de garantia" minLength={3} maxLength={1000} required /></div>
        <p className="text-xs text-muted-foreground">Se outra pessoa atualizar o registro, feche este formulário e abra novamente para conferir a revisão mais recente.</p>
        <div className="flex gap-2"><Button type="submit">{save.isPending ? 'Salvando…' : 'Salvar registro'}</Button><Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button></div>
      </fieldset></form>}
      {!!q.data.rows.length && <details><summary className="cursor-pointer text-sm">Histórico de garantias ({q.data.count} revisões)</summary><div className="mt-3 space-y-3">{q.data.rows.map(renderRow)}<div className="flex justify-end gap-2"><Button variant="outline" size="sm" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button><span>Página {page + 1}</span><Button variant="outline" size="sm" disabled={(page + 1) * 10 >= q.data.count} onClick={() => setPage(page + 1)}>Próxima</Button></div></div></details>}
    </>}
  </section>;
}
