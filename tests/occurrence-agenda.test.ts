import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agendaDate, occurrenceDeadline, agendaNextWeek, occurrenceReturnLabel } from '../src/lib/occurrence-agenda';

test('Janela de retorno cruza meses, ano e fevereiro bissexto sem mudar a referência local', () => {
  assert.equal(agendaNextWeek('2026-10-28'), '2026-11-04');
  assert.equal(agendaNextWeek('2026-12-29'), '2027-01-05');
  assert.equal(agendaNextWeek('2028-02-25'), '2028-03-03');
});
test('Prazo de retorno conta dias de calendário e preserva conclusão',()=>{
 assert.equal(occurrenceReturnLabel({status:'open',due_date:'2026-12-31'},'2027-01-01'),'Retorno atrasado há 1 dia');
 assert.equal(occurrenceReturnLabel({status:'working',due_date:'2028-03-01'},'2028-02-28'),'Retorno em 2 dias');
 assert.equal(occurrenceReturnLabel({status:'open',due_date:'2026-10-11'},'2026-10-11'),'Retorno hoje');
 assert.equal(occurrenceReturnLabel({status:'open',due_date:null},'2026-10-11'),'Sem retorno definido');
 assert.equal(occurrenceReturnLabel({status:'completed',due_date:'2026-01-01'},'2026-10-11'),'Concluída');
});

test('Agenda usa Fortaleza mesmo quando UTC já está no dia seguinte', () => {
  assert.equal(agendaDate(new Date('2026-10-11T01:30:00Z')), '2026-10-10');
  assert.equal(agendaDate(new Date('2026-10-11T03:00:00Z')), '2026-10-11');
});
test('Agenda distingue retornos e não marca conclusão como pendência', () => {
  const today = '2026-10-11';
  assert.equal(occurrenceDeadline({ status: 'open', due_date: '2026-10-10' }, today), 'overdue');
  assert.equal(occurrenceDeadline({ status: 'working', due_date: today }, today), 'today');
  assert.equal(occurrenceDeadline({ status: 'analysis', due_date: '2026-10-12' }, today), 'future');
  assert.equal(occurrenceDeadline({ status: 'waiting_owner', due_date: null }, today), 'unscheduled');
  assert.equal(occurrenceDeadline({ status: 'completed', due_date: '2026-10-10' }, today), 'completed');
});
