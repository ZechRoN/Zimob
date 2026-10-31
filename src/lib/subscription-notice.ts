export type SubscriptionCompany = {status: string; trial_ate?: string | null; subscription_ends_on?: string | null}
export type SubscriptionNotice = {kind:'trial'|'subscription'; state:'ending'|'expired'; endsOn:string; daysLeft:number}

/** Inclusive validity date, using the same UTC calendar as the database access rule. */
export function subscriptionNotice(company: SubscriptionCompany | null | undefined, now = new Date()): SubscriptionNotice | null {
 if (!company || !['trial','active'].includes(company.status)) return null
 const endsOn = company.status === 'trial' ? company.trial_ate : company.subscription_ends_on
 if (!endsOn || !/^\d{4}-\d{2}-\d{2}$/.test(endsOn)) return null
 const end = new Date(endsOn+'T00:00:00Z')
 if (!Number.isFinite(end.getTime()) || end.toISOString().slice(0,10)!==endsOn) return null
 const today = now.toISOString().slice(0,10)
 const daysLeft = Math.round((end.getTime()-Date.parse(today+'T00:00:00Z'))/86400000)
 if (daysLeft>7) return null
 return {kind:company.status==='trial'?'trial':'subscription',state:daysLeft<0?'expired':'ending',endsOn,daysLeft}
}
export function subscriptionNoticeKey(userId:string,companyId:string,notice:SubscriptionNotice,now=new Date()) {
 return ['zimob-subscription-notice:v1',userId,companyId,notice.kind,notice.state,notice.endsOn,now.toISOString().slice(0,10)].join(':')
}
export function subscriptionNoticeTitle(notice:SubscriptionNotice) {
 const name=notice.kind==='trial'?'Seu período de teste':'Sua assinatura'
 return `${name} ${notice.state==='expired'?'expirou':notice.daysLeft===0?'vence hoje':notice.daysLeft===1?'vence amanhã':`vence em ${notice.daysLeft} dias`}`
}
