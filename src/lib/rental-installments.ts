export function installmentEndMonth(start: string, count: number): string {
  if (!/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(start)) throw new Error('Informe uma primeira competência válida entre 1900 e 2199.');
  if (!Number.isInteger(count) || count < 1 || count > 120) throw new Error('Informe de 1 a 120 parcelas mensais.');
  const [year, month] = start.split('-').map(Number);
  const index = year * 12 + month - 1 + count - 1;
  const endYear = Math.floor(index / 12);
  if (endYear > 2199) throw new Error('A última competência deve ser até dezembro de 2199.');
  return `${endYear}-${String(index % 12 + 1).padStart(2, '0')}`;
}
