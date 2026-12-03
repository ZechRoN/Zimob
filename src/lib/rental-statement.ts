import { rentalMoney, RENTAL_PARTIES, type RentalClosing } from './rentals';

const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const date = (value?: string) => value?.split('-').reverse().join('/') ?? '—';
const statementStyle = `body{font-family:Arial,sans-serif;color:#172033;line-height:1.5;margin:32px auto;max-width:900px;padding:0 24px}h1{color:#2563eb;font-size:26px}h2{font-size:18px}table{border-collapse:collapse;width:100%;margin:20px 0}th,td{border:1px solid #dbe2ee;padding:10px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#eff6ff}.amount{white-space:nowrap;text-align:right}.notice{border:1px solid #dbe2ee;padding:12px;white-space:pre-wrap}.cancelled{color:#b91c1c;font-weight:bold}footer{font-size:12px;color:#475569;margin-top:28px}p{overflow-wrap:anywhere}@page{size:A4;margin:18mm}@media print{body{margin:0;padding:0;max-width:none}thead{display:table-header-group}tr{break-inside:avoid}}`;

export function rentalStatement(closing: RentalClosing) {
  const stamp = (value: string) => escape(new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' }));
  const s = closing.snapshot, p = s.preview;
  const totals = [['Locatário a pagar', p.tenant_total], ['Repasse estimado ao locador', p.owner_total], ['Saldo da imobiliária', p.agency_total]] as const;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Demonstrativo mensal — ${escape(s.contract.code)}</title><style>${statementStyle}</style></head><body>
<h1>Demonstrativo mensal de locação</h1><p><strong>${closing.status === 'cancelled' ? '<span class="cancelled">CANCELADO — registro histórico</span>' : 'Fechamento aprovado'} · Revisão ${escape(closing.revision)}</strong></p>
<p><strong>Contrato:</strong> ${escape(s.contract.code)}<br><strong>Competência:</strong> ${escape(p.month)}<br><strong>Imóvel:</strong> ${escape(s.property.title)}<br><strong>Locador:</strong> ${escape(s.landlord.name)}<br><strong>Locatário:</strong> ${escape(s.tenant.name)}<br><strong>Vencimento:</strong> ${escape(date(p.due_date))}<br><strong>Período calculado:</strong> ${escape(p.days)} de ${escape(p.month_days)} dias</p>
<h2>Composição dos valores</h2><table><thead><tr><th>Item</th><th>Devedor → credor</th><th>Base do cálculo</th><th>Valor</th></tr></thead><tbody>${p.lines.map((line) => `<tr><td>${escape(line.title)}</td><td>${escape(RENTAL_PARTIES[line.debtor])} → ${escape(RENTAL_PARTIES[line.creditor])}</td><td>${escape(line.basis)}</td><td class="amount">${escape(rentalMoney(line.amount))}</td></tr>`).join('')}</tbody></table>
<h2>Totais preservados no fechamento</h2><table><tbody>${totals.map(([label, amount]) => `<tr><th>${escape(label)}</th><td class="amount">${escape(rentalMoney(amount))}</td></tr>`).join('')}</tbody></table>
<p class="notice">Este demonstrativo não comprova pagamento, recebimento ou repasse e não substitui boleto ou nota fiscal. Valores negativos indicam crédito ou saldo a cobrir. O repasse estimado depende do recebimento e da conferência.</p>
<p><strong>Aprovado em:</strong> ${stamp(closing.closed_at)} · horário de Fortaleza</p>
${closing.status === 'cancelled' ? `<p class="notice cancelled">Cancelado em: ${closing.cancelled_at ? stamp(closing.cancelled_at) : 'Não informado'}<br>Motivo: ${escape(closing.cancellation_reason)}</p>` : ''}
<footer>Registro: ${escape(closing.id)}. Valores extraídos do fechamento preservado, sem recalcular os termos atuais do contrato. Situação consultada no momento do download; este arquivo não se atualiza depois. Para imprimir ou salvar em PDF, abra o arquivo no navegador e use Imprimir.</footer></body></html>`;
  const safeId = closing.id.replace(/[^a-zA-Z0-9-]/g, '');
  return { html, filename: `demonstrativo-${p.month.replace(/[^0-9-]/g, '')}-revisao-${closing.revision}-${safeId}.html` };
}

export function rentalTransferStatement(
  closing: RentalClosing,
  transfer: { id: string; amount: number; paid_on: string },
  reversed: boolean,
  kind: "transfer" | "receipt" = "transfer",
) {
  const { preview, contract, property, landlord } = closing.snapshot;
  const lines = preview.lines.filter((line) => line.creditor === 'landlord' || line.debtor === 'landlord');
  const money = (value: number) => escape(rentalMoney(value));
  const movement = kind === "receipt" ? "Recebimento do locatário" : "Repasse";
  const credits = lines.filter((line) => line.creditor === "landlord").reduce((total, line) => total + Number(line.amount), 0);
  const debits = lines.filter((line) => line.debtor === "landlord").reduce((total, line) => total + Number(line.amount), 0);
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Extrato do proprietário — ${escape(contract.code)}</title><style>${statementStyle}</style></head><body>
<h1>Extrato do proprietário</h1>
<p><strong>${escape(landlord.name)}</strong><br>Imóvel: ${escape(property.title)}<br>Contrato: ${escape(contract.code)}<br>Competência: ${escape(preview.month)} · Revisão ${escape(closing.revision)}<br>Locatário: ${escape(closing.snapshot.tenant.name)}<br>Vigência: ${escape(date(contract.start_date))} a ${escape(date(contract.end_date))}</p>
${reversed ? `<p class="notice cancelled">${movement} estornado</p>` : ''}
${closing.status === 'cancelled' ? '<p class="notice cancelled">Fechamento cancelado · Extrato histórico</p>' : ''}
<h2>Créditos e débitos da competência</h2>
<table><thead><tr><th>Descrição</th><th>Crédito</th><th>Débito</th></tr></thead><tbody>${lines.map((line) => `<tr><td>${escape(line.title)}</td><td class="amount">${line.creditor === 'landlord' ? money(line.amount) : '—'}</td><td class="amount">${line.debtor === 'landlord' ? money(line.amount) : '—'}</td></tr>`).join('')}</tbody></table>
<p>Créditos: ${money(credits)} · Débitos: ${money(debits)}</p>
<p><strong>Total previsto para o proprietário:</strong> ${money(preview.owner_total)}</p>
<h2>${movement} de ${escape(date(transfer.paid_on))}</h2>
<p><strong>Valor registrado:</strong> ${money(transfer.amount)}</p>
<footer>Registro ${escape(transfer.id)}. ${kind === "receipt" ? "Este extrato registra o recebimento. O repasse ao proprietário tem registro próprio." : "Este extrato se refere a um único repasse. O comprovante bancário é um arquivo separado."}</footer>
</body></html>`;
  const safeId = transfer.id.replace(/[^a-zA-Z0-9-]/g, '');
  return { html, filename: `extrato-proprietario-${preview.month.replace(/[^0-9-]/g, '')}-${safeId}.html` };
}
