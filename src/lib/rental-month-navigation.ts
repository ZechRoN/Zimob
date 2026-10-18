export function adjacentRentalMonth(month: string, direction: -1 | 1): string | null {
 if (!/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month)) return null;
 const [year,number]=month.split('-').map(Number);
 const ordinal=year*12+number-1+direction;
 const nextYear=Math.floor(ordinal/12);
 if(nextYear<1900||nextYear>2199)return null;
 return `${nextYear}-${String(ordinal%12+1).padStart(2,'0')}`;
}
