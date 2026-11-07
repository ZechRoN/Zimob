/** Accept Brazilian currency or canonical decimal input without silent rounding. */
export function parseDecimalInput(value: string | number, max = 999999999.99): number {
  const text = String(value)
    .trim()
    .replace(/^R\$\s*/, "")
    .replace(/[\u00a0 ]/g, "");
  let normalized: string;
  if (/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) {
    normalized = text.replace(/\./g, "").replace(",", ".");
  } else if (/^(?:0|[1-9]\d*)\.\d{1,2}$/.test(text)) normalized = text;
  else throw new Error("Informe um valor válido, com até duas casas decimais.");
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount < 0 || amount > max)
    throw new Error("Valor fora do limite permitido.");
  return amount;
}
