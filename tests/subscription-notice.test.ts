import { test } from 'node:test'
import assert from 'node:assert/strict'
import { subscriptionNotice, subscriptionNoticeKey } from '../src/lib/subscription-notice'

const now = new Date('2026-10-31T14:00:00Z')
test('Avisos de assinatura: sete dias, último dia e vencimento inclusivo', () => {
 const c = { status: 'active', subscription_ends_on: '2026-11-07' }
 assert.equal(subscriptionNotice(c, now)?.daysLeft, 7)
 assert.equal(subscriptionNotice({...c, subscription_ends_on:'2026-11-08'}, now), null)
 assert.equal(subscriptionNotice({...c, subscription_ends_on:'2026-10-31'}, now)?.state, 'ending')
 assert.equal(subscriptionNotice({...c, subscription_ends_on:'2026-10-30'}, now)?.state, 'expired')
})
test('Avaliação e assinatura usam datas distintas; suspensão manual não se passa por vencimento', () => {
 assert.equal(subscriptionNotice({status:'active',trial_ate:'2025-01-01'},now),null)
 assert.equal(subscriptionNotice({status:'trial',trial_ate:'2026-11-02',subscription_ends_on:'2025-01-01'},now)?.kind,'trial')
 for(const status of ['blocked','canceled']) assert.equal(subscriptionNotice({status,subscription_ends_on:'2025-01-01'},now),null)
 for(const date of ['', 'invalid','2026-02-30']) assert.equal(subscriptionNotice({status:'active',subscription_ends_on:date},now),null)
})
test('Avisos seguem o dia UTC do controle de acesso e se renovam por usuário, empresa, dia e validade', () => {
 const c={status:'trial',trial_ate:'2026-10-31'}
 assert.equal(subscriptionNotice(c,new Date('2026-10-31T23:59:59Z'))?.state,'ending')
 assert.equal(subscriptionNotice(c,new Date('2026-11-01T00:00:00Z'))?.state,'expired')
 const notice=subscriptionNotice(c,now)!
 const key=subscriptionNoticeKey('user','company',notice,now)
 assert.notEqual(key,subscriptionNoticeKey('other','company',notice,now))
 assert.notEqual(key,subscriptionNoticeKey('user','other',notice,now))
 assert.notEqual(key,subscriptionNoticeKey('user','company',notice,new Date('2026-11-01T00:00:00Z')))
 assert.notEqual(key,subscriptionNoticeKey('user','company',{...notice,endsOn:'2026-11-01'},now))
})
