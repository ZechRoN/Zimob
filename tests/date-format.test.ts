import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dateBR} from '../src/lib/format'

test('Datas de calendário não retrocedem um dia no fuso brasileiro; instantes continuam locais',()=>{
 const previous=process.env.TZ
 try {
  process.env.TZ='America/Fortaleza'
  assert.equal(dateBR('2026-10-31'),'31/10/2026')
  assert.equal(dateBR('2026-11-07'),'07/11/2026')
  assert.equal(dateBR('2026-10-31T01:00:00Z'),'30/10/2026')
  assert.equal(dateBR(null),'—')
 } finally {if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous}
})
