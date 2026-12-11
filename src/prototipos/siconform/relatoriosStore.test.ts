import 'fake-indexeddb/auto';
import {it,expect} from 'vitest';
import {salvarRelatorio,listarRelatorios,type RelatorioGerado} from './relatoriosStore';
it('preserva arquivo, autor, data, filtros e colunas para consulta posterior',async()=>{
 const record:RelatorioGerado={id:crypto.randomUUID(),nome:'relatorio.pdf',formato:'pdf',geradoPor:'ROBERTO JUNIOR',geradoEm:'2026-12-10T18:30:00Z',area:'Setorial',inicio:'2026-12-01',fim:'2026-12-10',quantidade:2,filtros:{Órgão:'SEPLAG','Minhas solicitações':true},colunas:['Solicitação','Órgão'],arquivo:new Blob(['PDF de teste'],{type:'application/pdf'})};
 await salvarRelatorio(record);const stored=(await listarRelatorios()).find(item=>item.id===record.id)!;
 expect(stored.geradoPor).toBe(record.geradoPor);expect(stored.geradoEm).toBe(record.geradoEm);expect(stored.filtros).toEqual(record.filtros);expect(stored.colunas).toEqual(record.colunas);expect(await stored.arquivo.text()).toBe('PDF de teste');
});
it('lista primeiro o relatório mais recente',async()=>{
 const base=(await listarRelatorios())[0];for(const stamp of ['2027-01-01T00:00:00Z','2028-01-01T00:00:00Z'])await salvarRelatorio({...base,id:crypto.randomUUID(),geradoEm:stamp});expect((await listarRelatorios())[0].geradoEm).toBe('2028-01-01T00:00:00Z');
});
