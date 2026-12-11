import {it,expect} from 'vitest';
import ExcelJS from 'exceljs';
import {gerarPlanilhaRelatorio} from './relatorioExcel';
it('gera XLSX com valores em colunas separadas e filtros sobre todas as linhas',async()=>{
 const bytes=await gerarPlanilhaRelatorio(['Solicitação','Órgão','Situação'],[['0001/2026','SEPLAG','Aberto'],['0002/2026','SEFAZ','Concluido']],[['SICONFORME'],['Período','2026-12-01','2026-12-10'],['Escopo','Todos'],['Filtros','Todos']]);
 const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(Buffer.from(bytes) as never);const sheet=workbook.getWorksheet('Solicitações')!;
 expect(sheet.getCell('A5').value).toBe('Solicitação');expect(sheet.getCell('B6').value).toBe('SEPLAG');expect(sheet.getCell('C7').value).toBe('Concluido');expect(sheet.autoFilter).toBe('A5:C7');expect(sheet.views[0]).toMatchObject({state:'frozen',ySplit:5});expect(sheet.getTable('Solicitacoes')).toBeTruthy();
});
