type ExportRow={code:string;status:'draft'|'active'|'ended';property_title:string|null;landlord_name:string|null;tenant_name:string|null;rent:number};
export function pendingClosingCsv(input:{month:string;page:number;count:number;code:string;status:''|'active'|'ended';rows:ExportRow[];complete?:boolean}):string {
 const cell=(value:unknown)=>{
  let text=String(value??'');
  const firstMeaningful=Array.from(text).find(char=>char.charCodeAt(0)>32&&char.trim()!=='');
  if(firstMeaningful&&'=+@-'.includes(firstMeaningful)||/^[\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
 };
 const statuses={active:'Ativo',ended:'Encerrado',draft:'Rascunho'};
 const lines:unknown[][]=[
  [input.complete?'Fechamentos pendentes — todos os resultados filtrados':'Fechamentos pendentes — página exibida'],
  ['Competência','Página','Total de contratos filtrados','Código aplicado','Situação aplicada'],
  [input.month,input.complete?'Todas':input.page+1,input.count,input.code,input.status==='active'?'Ativos':input.status==='ended'?'Encerrados':'Ativos e encerrados'],
  ['Retrato da consulta exibida. Não comprova pagamento nem representa o total calculado da competência.'],
  [],['Contrato','Situação atual','Imóvel','Locador','Locatário','Aluguel contratual (R$)'],
  ...input.rows.map(row=>[row.code,statuses[row.status],row.property_title,row.landlord_name,row.tenant_name,row.rent.toFixed(2).replace('.',',')]),
 ];
 return '\ufeff'+lines.map(line=>line.map(cell).join(';')).join('\r\n')+'\r\n';
}
