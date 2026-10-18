export function contractDeadlineWindow(today: string,days:30|60|90=30) {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function contractDaysRemaining(today:string,end:string):number {
 return Math.round((new Date(`${end}T12:00:00Z`).getTime()-new Date(`${today}T12:00:00Z`).getTime())/86400000);
}
