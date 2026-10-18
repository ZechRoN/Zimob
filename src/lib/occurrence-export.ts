type OccurrenceExportRow={id:string;contract:string;title:string;category:string;priority:string;status:string;responsible:string;dueDate:string|null};
export function occurrencePageCsv(input:{today:string;page:number;count:number;filters:Record<string,string>;rows:OccurrenceExportRow[];complete?:boolean}):string {
 const cell=(value:unknown)=>{
  let text=String(value??'');
  const first=Array.from(text).find(char=>char.charCodeAt(0)>32&&char.trim()!=='');
  if(first&&'=+@-'.includes(first)||/^[\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
 };
 const lines:unknown[][]=[[input.complete?'Ocorrências — todos os resultados filtrados':'Ocorrências — página exibida'],['Data de referência','Página','Total filtrado','Linhas nesta exportação'],[input.today,input.complete?'Todas':input.page+1,input.count,input.rows.length],[input.complete?'Todos os atendimentos filtrados na consulta. Não inclui documentos, mensagens ou histórico.':'Somente os atendimentos desta página. Não inclui documentos, mensagens ou histórico.'],...Object.entries(input.filters),[],['Identificador','Contrato','Título','Tipo','Urgência','Situação','Responsável','Data de retorno'],...input.rows.map(row=>[row.id,row.contract,row.title,row.category,row.priority,row.status,row.responsible,row.dueDate])];
 return '\ufeff'+lines.map(line=>line.map(cell).join(';')).join('\r\n')+'\r\n';
}
