export function serviceUpdateMessage(input: {
  kind: string;
  date: string;
  time: string;
  provider: string;
  details: string;
}) {
  const titles: Record<string, string> = {
    visit: "Visita combinada",
    progress: "Andamento do serviço",
    completion: "Conclusão informada pela imobiliária",
    availability: "Disponibilidade sugerida pelo proprietário",
    unresolved: "Problema ainda não resolvido — relato do proprietário",
    checked: "Conferência relatada pelo proprietário",
  };
  if (!Object.hasOwn(titles, input.kind)) throw new Error("Selecione o tipo de atualização.");
  const details = input.details.trim(),
    provider = input.provider.trim();
  if (details.length < 3 || details.length > 4500)
    throw new Error("Informe os detalhes, entre 3 e 4.500 caracteres.");
  if (provider.length > 200) throw new Error("O nome do prestador deve ter até 200 caracteres.");
  if (
    input.date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
      input.date < "1900-01-01" ||
      input.date > "2199-12-31" ||
      !Number.isFinite(Date.parse(input.date + "T00:00:00Z")) ||
      new Date(input.date + "T00:00:00Z").toISOString().slice(0, 10) !== input.date)
  )
    throw new Error("Informe uma data válida.");
  if (input.time && (!input.date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)))
    throw new Error("Confira a data e o horário.");
  if (input.kind === "visit" && (!input.date || !input.time || provider.length < 2))
    throw new Error("A visita exige data, horário e nome do prestador.");
  if (input.kind === "availability" && (!input.date || !input.time))
    throw new Error("Informe data e horário da disponibilidade sugerida.");
  const lines = [titles[input.kind]];
  if (input.date)
    lines.push(
      "Data: " +
        input.date.split("-").reverse().join("/") +
        (input.time ? " às " + input.time + " (horário de Fortaleza)" : ""),
    );
  if (provider) lines.push("Prestador: " + provider);
  lines.push("", details);
  const message = lines.join("\n");
  if (message.length > 5000) throw new Error("Reduza os detalhes para caber na mensagem.");
  return message;
}
