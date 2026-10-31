import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export function SubscriptionValidityForm({company,onSaved}:{company:{id:string;status:string;trial_ate?:string|null;subscription_ends_on?:string|null};onSaved:(value:string|null)=>void}) {
 const trial=company.status==='trial'
 const initial=(trial?company.trial_ate:company.subscription_ends_on)??''
 const [value,setValue]=useState(initial)
 const [saving,setSaving]=useState(false)
 const qc=useQueryClient()
 return <form className="rounded-xl border p-4 space-y-3" onSubmit={async e=>{
  e.preventDefault();setSaving(true)
  try{
   const update=trial?{trial_ate:value||null}:{subscription_ends_on:value||null}
   const {data,error}=await supabase.from('company').update(update).eq('id',company.id).select('id').single()
   if(error)throw error
   if(!data)throw Error('Imobiliária não encontrada ou acesso negado')
   onSaved(value||null)
   await Promise.all([qc.invalidateQueries({queryKey:['master-list']}),qc.invalidateQueries({queryKey:['current-user']})])
   toast.success('Validade atualizada')
  }catch(error){toast.error(error instanceof Error?error.message:'Não foi possível atualizar a validade')}
  finally{setSaving(false)}
 }}>
  <Label htmlFor="subscription-validity">{trial?'Avaliação válida até':'Assinatura válida até'}</Label>
  <Input id="subscription-validity" type="date" value={value} onChange={e=>setValue(e.target.value)} disabled={saving} required={trial} />
  <p className="text-xs text-muted-foreground">{trial?'O teste permanece válido até a data informada.':'Avisos nos últimos 7 dias e após o vencimento. Sem data, não há aviso de assinatura. A suspensão da conta é manual.'}</p>
  <Button type="submit" className="w-full" disabled={saving||value===initial}>{saving?'Salvando…':'Salvar validade'}</Button>
 </form>
}
