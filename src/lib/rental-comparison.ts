import type { RentalPreview } from './rentals';

function cents(amount: number) {
  const value = Math.round(amount * 100);
  if (!Number.isFinite(amount) || !Number.isSafeInteger(value)) throw new Error('Não foi possível conferir os valores desta comparação.');
  return value;
}
export function compareRentalPreviews(saved: RentalPreview, current: RentalPreview) {
  if (saved.month !== current.month) throw new Error('Compare valores da mesma competência.');
  const fields = [['Locatário a pagar','tenant_total'],['Repasse estimado','owner_total'],['Saldo da imobiliária','agency_total']] as const;
  const totals = fields.map(([label,key]) => ({label,saved:saved[key],current:current[key],difference:(cents(current[key])-cents(saved[key]))/100}));
  const items = (p: RentalPreview) => p.lines.map(line => JSON.stringify([line.title,cents(line.amount),line.debtor,line.creditor,line.basis])).sort();
  return {totals, itemsChanged: JSON.stringify(items(saved)) !== JSON.stringify(items(current)), datesChanged: saved.due_date !== current.due_date || saved.days !== current.days || saved.month_days !== current.month_days};
}
