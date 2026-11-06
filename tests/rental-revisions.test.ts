import {test} from 'node:test'
import assert from 'node:assert/strict'
import {adjustedRent} from '../src/lib/rental-revisions'
test('Reajuste percentual preserva centavos, descontos e arredondamento comercial',()=>{
 assert.equal(adjustedRent(4725,'10'),5197.5)
 assert.equal(adjustedRent(1000,'-10'),900)
 assert.equal(adjustedRent(0.01,'50'),0.02)
 assert.equal(adjustedRent(0.01,'-50'),0.01)
 assert.equal(adjustedRent(100,'0,01'),100.01)
 for(const percent of ['-100','inválido','1.001','9999999999']) assert.throws(()=>adjustedRent(1000,percent))
})
