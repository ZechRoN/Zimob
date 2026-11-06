import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseImportCsv,mapImportRows,IMPORT_COLUMNS} from '../src/lib/registry-import'
test('CSV importa aspas, quebra de linha, delimitador e BOM sem confundir colunas',()=>{
 const csv='\uFEFFcodigo_origem;nome;tipo;papeis\r\nA1;"Ana; Silva";pf;locador\r\nA2;"Empresa ""Boa""\nMoradia";pj;proprietario'
 const parsed=parseImportCsv(csv)
 assert.equal(parsed.rows[0][1],'Ana; Silva')
 assert.equal(parsed.rows[1][1],'Empresa "Boa"\nMoradia')
 assert.throws(()=>parseImportCsv('nome;nome\nAna;Bia'),/repetido/)
 assert.throws(()=>parseImportCsv('nome;tipo\n"Aspas abertas;pf'),/aspas/)
 assert.throws(()=>parseImportCsv('nome;tipo\nAna;pf;extra'),/colunas/)
})
test('Mapeamento exige origem única, não publica imóveis e mantém contratos em rascunho',()=>{
 const people=parseImportCsv('codigo_origem;nome;tipo;papeis\nA1;Ana Silva;pf;locador|proprietario')
 const mapping=Object.fromEntries(people.headers.map((h,i)=>[h,i]))
 const rows=mapImportRows('people',people,mapping)
 assert.deepEqual(rows[0].data.roles,['locador','proprietario'])
 assert.throws(()=>mapImportRows('people',{...people,rows:[...people.rows,...people.rows]},mapping),/repetido/)
 assert.ok(IMPORT_COLUMNS.contracts.some(c=>c.key==='property_code'))
 assert.equal(IMPORT_COLUMNS.properties.some(c=>c.key==='status'),false)
})
