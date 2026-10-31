export const brl = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export const dateBR = (s: string | Date | null | undefined) => {
  if (!s) return "—";
  // A database DATE has no timezone; preserve its calendar day in every browser.
  if (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(s + 'T00:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  }
  const d = typeof s === "string" ? new Date(s) : s;
  return d.toLocaleDateString("pt-BR");
};

export const dateTimeBR = (s: string | Date | null | undefined) => {
  if (!s) return "—";
  const d = typeof s === "string" ? new Date(s) : s;
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
