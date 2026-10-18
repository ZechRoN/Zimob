import {OCCURRENCE_STATUS,OCCURRENCE_CATEGORY,OCCURRENCE_PRIORITY,OCCURRENCE_PARTY,type RentalOccurrence} from './rental-occurrences';
const labels={title:'Título',description:'Descrição',category:'Tipo do problema',priority:'Urgência',requester:'Solicitante',status:'Situação',responsible:'Responsável',due_date:'Próximo retorno',executor:'Prestador',estimated_cost:'Orçamento',cost_party:'Responsável pelo custo',approved_name:'Aprovação registrada por',approved_at:'Data da aprovação',completed_at:'Data da conclusão'} as const;
type Field=keyof typeof labels;
function display(field:Field,row:RentalOccurrence):string {
 const value=row[field];
 if(value==null||value==='')return 'Não informado';
 if(field==='status')return OCCURRENCE_STATUS[row.status];
 if(field==='category')return OCCURRENCE_CATEGORY[row.category];
 if(field==='priority')return OCCURRENCE_PRIORITY[row.priority];
 if(field==='requester')return OCCURRENCE_PARTY[row.requester];
 if(field==='cost_party')return row.cost_party?OCCURRENCE_PARTY[row.cost_party]:'Não informado';
 if(field==='estimated_cost')return Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 if(field==='due_date')return String(value).split('-').reverse().join('/');
 if(field==='approved_at'||field==='completed_at')return new Date(String(value)).toLocaleString('pt-BR',{timeZone:'America/Fortaleza'});
 return String(value);
}
export function occurrenceChanges(before:RentalOccurrence,after:RentalOccurrence) {
 return (Object.keys(labels) as Field[]).filter(field=>before[field]!==after[field]).map(field=>({field,label:labels[field],before:display(field,before),after:display(field,after)}));
}
