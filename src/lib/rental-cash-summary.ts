type Payment = { amount:number; reverses_id:string|null };
function cents(value:number) {
 const number=Number(value), rounded=Math.round(number*100);
 if(!Number.isFinite(number)||!Number.isSafeInteger(rounded)||Math.abs(number*100-rounded)>0.00001)throw new Error('Valor monetário inválido.');
 return rounded;
}
export function cashSummary(expected:number,entries:Payment[]) {
 const target=Math.max(cents(expected),0);
 const paid=entries.reduce((sum,row)=>{const value=cents(row.amount);if(value<=0)throw new Error('Pagamento inválido.');const next=sum+(row.reverses_id?-value:value);if(!Number.isSafeInteger(next))throw new Error('Total fora do limite.');return next;},0);
 return {paid:paid/100,pending:Math.max(target-paid,0)/100,excess:Math.max(paid-target,0)/100,status:paid>target?'excess':paid===target?'settled':paid>0?'partial':'open'};
}
