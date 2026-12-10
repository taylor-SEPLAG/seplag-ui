import type { V2Record } from "./v2Store";
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
function references(value:unknown,ids:Set<string>,context=false):boolean {
 if(typeof value==='string') return context&&ids.has(value.trim());
 if(Array.isArray(value)) return value.some(item=>references(item,ids,context));
 if(!value||typeof value!=='object')return false;
 return Object.entries(value).some(([key,item])=>{
  const name=normalize(key);
  if(['historico','auditoria','events','logs'].includes(name))return false;
  const referenceField=(name.includes('tabela')&&(name.includes('referencia')||name.includes('vencimento')||name.includes('excecao')||name==='tabelaid'||name==='tabela'))||(context&&['id','tableid','registroid','referenciaid','valor','value'].includes(name));
  return references(item,ids,referenceField);
 });
}
export function v2ExceptionUsage(record:V2Record):string|null {
 if(typeof window==='undefined')return null;
 const ids=new Set([record.id,record.tableId,'TV-'+String(record.tableNumber||0).padStart(4,'0')]);
 try {
  for(const storage of [window.localStorage,window.sessionStorage])for(let index=0;index<storage.length;index++){
   const key=storage.key(index);if(!key||!/(ingresso|vinculo)/i.test(key)||/(historico|auditoria|log)/i.test(key))continue;
   const text=storage.getItem(key);if(!text||!/^\s*[\[{]/.test(text))continue;
   const records:unknown=JSON.parse(text);
   if(references(records,ids))return 'Não é possível encerrar esta exceção: existem vínculos ou ingressos que utilizam esta tabela como referência.';
  }
 }catch{return 'Não foi possível verificar os vínculos e ingressos associados. Tente novamente antes de encerrar a exceção.';}
 return null;
}
