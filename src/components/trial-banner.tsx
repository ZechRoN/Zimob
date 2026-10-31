import { Link } from "@tanstack/react-router";
import { AlertTriangle, Clock } from "lucide-react";
import { subscriptionNotice, subscriptionNoticeTitle, type SubscriptionCompany } from '@/lib/subscription-notice';

export function TrialBanner({company,isSuspended}:{company?:SubscriptionCompany|null;isSuspended:boolean}) {
 const notice=subscriptionNotice(company);
 if(!notice&&!isSuspended)return null;
 const expired=notice?.state==='expired'||isSuspended;
 const Icon=expired?AlertTriangle:Clock;
 return <div role="status" className={`px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2 ${expired?'bg-destructive/10 text-destructive':'bg-primary/10 text-primary'}`}>
  <span className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0" />{notice?subscriptionNoticeTitle(notice):'Acesso suspenso. Fale com o administrador.'}</span>
  <Link to="/app/plano" className="underline font-medium">{expired?'Regularizar':'Ver plano'}</Link>
 </div>;
}
