import type { RentalOccurrence } from './rental-occurrences';

export function agendaDate(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function agendaNextWeek(today: string) {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 7);
  return date.toISOString().slice(0, 10);
}
export function occurrenceDeadline(row: Pick<RentalOccurrence, 'status' | 'due_date'>, today: string) {
  if (row.status === 'completed') return 'completed';
  if (!row.due_date) return 'unscheduled';
  if (row.due_date < today) return 'overdue';
  if (row.due_date === today) return 'today';
  return 'future';
}
export function occurrenceReturnLabel(row:Pick<RentalOccurrence,'status'|'due_date'>,today:string) {
 if(row.status==='completed')return 'Concluída';
 if(!row.due_date)return 'Sem retorno definido';
 const days=Math.round((Date.parse(`${row.due_date}T12:00:00Z`)-Date.parse(`${today}T12:00:00Z`))/86400000);
 if(days===0)return 'Retorno hoje';
 const amount=Math.abs(days),unit=amount===1?'dia':'dias';
 return days<0?`Retorno atrasado há ${amount} ${unit}`:`Retorno em ${amount} ${unit}`;
}
