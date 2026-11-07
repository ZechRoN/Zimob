import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseDecimalInput} from '../src/lib/money-input'
import {rentalTermsInput} from '../src/lib/rental-input'

test('Valores brasileiros aceitam moeda, milhares e centavos sem arredondar entrada inválida',()=>{
 for(const value of ['R$ 2.000,00','2.000,00','2000,00','2000.00','2.000'])assert.equal(parseDecimalInput(value),2000)
 assert.equal(parseDecimalInput('0,01'),0.01)
 assert.equal(parseDecimalInput('999.999.999,99'),999999999.99)
 for(const value of ['','abc','1,234.56','1,234','0.001','Infinity','-1'])assert.throws(()=>parseDecimalInput(value))
})
const values={code:'',property_id:'p',landlord_id:'l',tenant_id:'t',start_date:'2026-01-01',end_date:'2026-12-31',rent:'R$ 2.000,00',admin_fee_type:'fixed',admin_fixed_amount:'R$ 180,00',due_day:'10',due_month_offset:'1',proration:'actual_days',letting_rate:'0',notes:''}
test('Contrato exige partes distintas, datas válidas e escolha de administração',()=>{
 const terms=rentalTermsInput(values,false,false)
 assert.equal(terms.rent,2000);assert.equal(terms.admin_rate,0);assert.equal(terms.admin_fixed_amount,180)
 assert.throws(()=>rentalTermsInput({...values,tenant_id:'l'},false,false),/diferentes/)
 assert.throws(()=>rentalTermsInput({...values,start_date:'2026-02-30'},false,false),/data/i)
 assert.throws(()=>rentalTermsInput({...values,end_date:'2025-12-31'},false,false),/término/i)
 assert.throws(()=>rentalTermsInput({...values,admin_fee_type:''},false,false),/tipo de administração/i)
 assert.equal(rentalTermsInput({...values,admin_fee_type:'percentage',admin_rate:'6,5'},false,false).admin_rate,6.5)
})
