import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { type RentalClosing, type RentalReview, rentalMoney, RENTAL_PARTIES } from '@/lib/rentals';
import { compareRentalPreviews } from '@/lib/rental-comparison';
import { registryError } from '@/lib/people-property';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export function RentalClosingComparison({ closing }: { closing: RentalClosing }) {
  const [open,setOpen] = useState(false);
  const q = useQuery({
    queryKey:['rental-closing-comparison',closing.company_id,closing.contract_id,closing.id], enabled:open, staleTime:0,
    queryFn:async()=>{
      const [saved,current] = await Promise.all([
        supabase.from('rental_closing').select('*').eq('company_id',closing.company_id).eq('contract_id',closing.contract_id).eq('id',closing.id).single(),
        supabase.rpc('zimob_rental_review',{input:{contract_id:closing.contract_id,month:closing.month.slice(0,7)}}),
      ]);
      if(saved.error) throw saved.error;
      if(current.error) throw current.error;
      const snapshot = saved.data as RentalClosing, review = current.data as unknown as RentalReview;
      if(snapshot.month!==closing.month || review.contract.id!==closing.contract_id || review.contract.company_id!==closing.company_id) throw new Error('Não foi possível conferir o contrato e a competência.');
      return {snapshot,review,comparison:compareRentalPreviews(snapshot.snapshot.preview,review.preview)};
    },
  });
  return <>
    <Button variant="outline" size="sm" onClick={()=>setOpen(true)}>Comparar com prévia atual</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>Comparação da competência {closing.month.slice(0,7)}</DialogTitle><DialogDescription>Diferença = prévia atual menos valores preservados. A comparação não modifica o fechamento e não comprova recebimento ou repasse.</DialogDescription></DialogHeader>
      {q.isFetching ? <p role="status">Conferindo os valores atuais…</p> : q.isError ? <div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={()=>q.refetch()}>Tentar novamente</Button></div> : q.data && <div className="space-y-4">
        <p className="text-sm">Contrato {q.data.snapshot.snapshot.contract.code} · Revisão {q.data.snapshot.revision} · {q.data.snapshot.status==='closed'?'Aprovada':'Cancelada'}</p>
        {q.data.snapshot.status==='cancelled' && <p className="text-sm text-destructive">Esta revisão foi cancelada: {q.data.snapshot.cancellation_reason}. A comparação usa seus valores históricos.</p>}
        <Button variant="outline" disabled={q.isFetching} onClick={()=>q.refetch()}>Atualizar comparação</Button>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="p-2 text-left">Valor</th><th className="p-2 text-right">Preservado</th><th className="p-2 text-right">Prévia atual</th><th className="p-2 text-right">Diferença</th></tr></thead><tbody>{q.data.comparison.totals.map(row=><tr key={row.label} className="border-t"><th className="p-2 text-left font-medium">{row.label}</th><td className="p-2 text-right whitespace-nowrap">{rentalMoney(row.saved)}</td><td className="p-2 text-right whitespace-nowrap">{rentalMoney(row.current)}</td><td className="p-2 text-right whitespace-nowrap">{rentalMoney(row.difference)}</td></tr>)}</tbody></table></div>
        <p className="text-sm">{q.data.comparison.itemsChanged?'A composição dos itens mudou. Confira as duas listas abaixo.':'A composição dos itens permanece igual.'}</p>
        <p className="text-sm">{q.data.comparison.datesChanged?'Vencimento ou dias considerados mudaram.':'Vencimento e dias considerados permanecem iguais.'}</p>
        {[["Valores preservados",q.data.snapshot.snapshot.preview],["Prévia atual",q.data.review.preview]].map(([title,p])=>{const preview=p as RentalReview['preview'];return <details key={String(title)} className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">{String(title)} — itens e datas</summary><p className="mt-2 text-sm">Vencimento {preview.due_date.split('-').reverse().join('/')} · {preview.days} de {preview.month_days} dias</p><div className="mt-2 space-y-2">{preview.lines.map((line,index)=><article key={index} className="rounded-md bg-muted/40 p-3 text-sm"><p className="break-words">{line.title} · {rentalMoney(line.amount)}</p><p>{RENTAL_PARTIES[line.debtor]} → {RENTAL_PARTIES[line.creditor]}</p><p className="break-words text-muted-foreground">{line.basis}</p></article>)}</div></details>})}
      </div>}
    </DialogContent></Dialog>
  </>;
}
