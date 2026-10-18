export function validOccurrencePeriod(start:string,end:string):boolean {
 const valid=(value:string)=>{
  if(!/^(19|20|21)\d{2}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(value))return false;
  const date=new Date(value+'T12:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
 };
 return valid(start)&&valid(end)&&start<=end;
}
