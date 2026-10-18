export async function collectPendingPages<T extends {id:string}>(fetchPage:(page:number)=>Promise<{count:number;rows:T[]}>,pageSize=20):Promise<{count:number;rows:T[]}> {
 if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>100)throw new Error('Tamanho de página inválido.');
 const rows:T[]=[],seen=new Set<string>();let count:number|undefined;
 for(let page=0;page<Math.ceil(10000/pageSize);page++){
  const result=await fetchPage(page);
  if(!Number.isSafeInteger(result.count)||result.count<0||!Array.isArray(result.rows))throw new Error('Não foi possível conferir a lista para exportação.');
  if(result.count>10000)throw new Error('A exportação ultrapassa o limite de 10.000 registros. Restrinja os filtros.');
  count??=result.count;
  if(result.count!==count||result.rows.length!==Math.min(pageSize,count-page*pageSize))throw new Error('A lista mudou durante a exportação. Atualize a lista e tente novamente.');
  for(const row of result.rows){if(!row.id||seen.has(row.id))throw new Error('A lista mudou durante a exportação. Atualize as pendências e tente novamente.');seen.add(row.id);rows.push(row);}
  if(rows.length===count)return {count,rows};
 }
 throw new Error('A exportação ultrapassa o limite permitido.');
}
