export function quoteAmountCents(value: string) {
  const text = value.trim();
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(text))
    throw new Error("Informe o valor sem separador de milhar, com até dois centavos.");
  const [whole, fraction = ""] = text.replace(",", ".").split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (cents < 1 || cents > 999999999)
    throw new Error("Informe um valor entre R$ 0,01 e R$ 9.999.999,99.");
  return cents;
}
export const QUOTE_STATUS = {
  pending: "Aguardando decisão",
  accepted: "Aceito pelo proprietário",
  declined: "Recusado pelo proprietário",
  withdrawn: "Retirado pela imobiliária",
} as const;
