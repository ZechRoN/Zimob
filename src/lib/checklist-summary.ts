import type { OccurrenceTask } from './occurrence-checklist';

export type ChecklistSummary = { total: number; done: number; pending: number; percent: number; next: string[] };
export function summarizeChecklists(occurrenceIds: string[], tasks: Pick<OccurrenceTask, 'occurrence_id' | 'title' | 'done' | 'archived'>[]) {
  const summaries = new Map<string, ChecklistSummary>(occurrenceIds.map((id) => [id, {total:0,done:0,pending:0,percent:0,next:[]}]));
  for (const task of tasks) {
    const summary = summaries.get(task.occurrence_id);
    if (!summary || task.archived) continue;
    summary.total++;
    if (task.done) summary.done++;
    else { summary.pending++; if (summary.next.length < 3) summary.next.push(task.title); }
  }
  for (const summary of summaries.values()) summary.percent = summary.total ? Math.round(summary.done / summary.total * 100) : 0;
  return summaries;
}
