import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CalendarClock, CircleAlert } from 'lucide-react'
import { useCurrentUser } from '@/hooks/use-current-user'
import { subscriptionNotice, subscriptionNoticeKey, subscriptionNoticeTitle } from '@/lib/subscription-notice'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { dateBR } from '@/lib/format'

export function SubscriptionNoticeModal() {
 const {data}=useCurrentUser()
 const [now,setNow]=useState(()=>new Date())
 const [dismissed,setDismissed]=useState('')
 useEffect(()=>{
  const refresh=()=>setNow(new Date())
  const timer=window.setInterval(refresh,60_000)
  window.addEventListener('focus',refresh)
  return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[])
 const notice=subscriptionNotice(data?.company,now)
 if(!notice || !data?.company?.id || data.isSuperAdmin) return null
 const key=subscriptionNoticeKey(data.userId,data.company.id,notice,now)
 let saved=false
 try{saved=localStorage.getItem(key)==='seen'}catch{/* In-memory dismissal still works when storage is unavailable. */}
 const dismiss=()=>{setDismissed(key);try{localStorage.setItem(key,'seen')}catch{/* Storage is optional. */}}
 const expired=notice.state==='expired'
 const Icon=expired?CircleAlert:CalendarClock
 return <Dialog open={dismissed!==key&&!saved} onOpenChange={open=>{if(!open)dismiss()}}>
  <DialogContent data-subscription-notice className="max-w-[calc(100%_-_2rem)] sm:max-w-md rounded-2xl overflow-y-auto max-h-[90dvh]">
   <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${expired?'bg-destructive/10 text-destructive':'bg-primary/10 text-primary'}`}><Icon className="h-7 w-7" aria-hidden="true" /></div>
   <DialogHeader>
    <DialogTitle className="text-xl leading-snug">{subscriptionNoticeTitle(notice)}</DialogTitle>
    <DialogDescription className="leading-relaxed">{expired?'Entre em contato com o administrador do Zimob para regularizar a validade do plano.':'Organize a renovação com o administrador do Zimob para manter sua assinatura em dia.'}</DialogDescription>
   </DialogHeader>
   <div className="rounded-xl border bg-muted/40 p-4 text-sm space-y-1">
    <p className="font-medium">{data.company.name}</p>
    <p className="text-muted-foreground">{expired?'Validade encerrada em':'Válida até'} <strong className="text-foreground">{dateBR(notice.endsOn)}</strong></p>
    <p className="text-muted-foreground">{notice.kind==='trial'?'Período de teste':'Assinatura'} · <span className="capitalize">{data.company.plano}</span></p>
   </div>
   <p className="text-xs text-muted-foreground">A renovação é combinada com o administrador. Este aviso não realiza cobrança automática.</p>
   <DialogFooter className="gap-2 sm:gap-0">
    <Button variant="outline" onClick={dismiss}>{expired?'Entendi':'Lembrar amanhã'}</Button>
    <Button asChild><Link to="/app/plano" onClick={dismiss}>{expired?'Regularizar assinatura':'Ver meu plano'}</Link></Button>
   </DialogFooter>
  </DialogContent>
 </Dialog>
}
