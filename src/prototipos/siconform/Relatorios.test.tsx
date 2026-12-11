// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import 'fake-indexeddb/auto';
vi.mock('jspdf',()=>({jsPDF:class {setFontSize(){}text(){}setDrawColor(){}line(){}addPage(){}splitTextToSize(value:string){return [value];}output(){return new Blob(['PDF'],{type:'application/pdf'});}}}));
import {Relatorios,filtrarRelatorio} from './Relatorios';
import {criar,vazio} from './model';
afterEach(cleanup);
function data(){return ['2026-12-01T03:59:59Z','2026-12-01T04:00:00Z','2026-12-03T03:59:59Z','2026-12-03T04:00:00Z'].map((date,index)=>({...criar({...vazio(),assunto:'Solicitação '+index,solicitante:'ROBERTO JUNIOR',orgao:'SEPLAG',numeroFolha:'1',nomeFolha:'Normal',competencia:'12/2026',escopo:'Toda a folha',descricao:'Conferir folha'},[],'Setorial',date),id:'report-'+index,protocolo:'SC-2026-000'+index}));}
it('inclui os dois limites do período no fuso de Cuiabá',()=>{const rows=filtrarRelatorio(data(),'2026-12-01','2026-12-02',false,'');expect(rows.map(item=>item.id)).toEqual(['report-2','report-1']);});
it('filtra por solicitante e situação',()=>{const items=data();items[1].solicitante='Outra pessoa';items[2].situacao='Concluido';expect(filtrarRelatorio(items,'2026-12-01','2026-12-02',true,'Concluido').map(item=>item.id)).toEqual(['report-2']);});
it('gera prévia por período e disponibiliza exportações',async()=>{render(<Relatorios chamados={data()} abrir={()=>{}}/>);fireEvent.change(screen.getByLabelText('Data inicial'),{target:{value:'2026-12-01'}});fireEvent.change(screen.getByLabelText('Data final'),{target:{value:'2026-12-02'}});fireEvent.click(screen.getByRole('button',{name:'Gerar relatório'}));expect(screen.getByText('2 solicitações encontradas')).toBeTruthy();await waitFor(()=>expect((screen.getByRole('button',{name:'Exportar Excel'}) as HTMLButtonElement).disabled).toBe(false));expect(screen.queryByRole('button',{name:'Exportar PDF'})).toBeNull();});
it('impede geração com período invertido',()=>{render(<Relatorios chamados={data()} abrir={()=>{}}/>);fireEvent.change(screen.getByLabelText('Data inicial'),{target:{value:'2026-12-02'}});fireEvent.change(screen.getByLabelText('Data final'),{target:{value:'2026-12-01'}});expect((screen.getByRole('button',{name:'Gerar relatório'}) as HTMLButtonElement).disabled).toBe(true);});

it('combina órgão, responsável e prioridade no relatório',()=>{
 const items=data();items[1].orgao='SEFAZ';items[1].prioridade='Alta';items[2].orgao='SEPLAG';
 expect(filtrarRelatorio(items,'2026-12-01','2026-12-02',false,'',{orgao:'SEFAZ',responsavel:items[1].responsavel,prioridade:'Alta'}).map(item=>item.id)).toEqual(['report-1']);
 expect(filtrarRelatorio(items,'2026-12-01','2026-12-02',false,'',{orgao:'SEFAZ',prioridade:'Baixa'})).toHaveLength(0);
});
it('personaliza os campos da prévia apenas ao gerar o relatório',async()=>{
 render(<Relatorios chamados={data()} abrir={()=>{}}/>);
 fireEvent.change(screen.getByLabelText('Data inicial'),{target:{value:'2026-12-01'}});fireEvent.change(screen.getByLabelText('Data final'),{target:{value:'2026-12-02'}});
 fireEvent.click(screen.getByRole('checkbox',{name:'Órgão'}));
 fireEvent.click(screen.getByRole('button',{name:'Gerar relatório'}));
 await waitFor(()=>expect((screen.getByRole('button',{name:'Gerar relatório'}) as HTMLButtonElement).disabled).toBe(false));
 expect(screen.queryByRole('columnheader',{name:'Órgão'})).toBeNull();
 expect(screen.getByRole('columnheader',{name:'Solicitação'})).toBeTruthy();
 fireEvent.click(screen.getByRole('checkbox',{name:'Órgão'}));
 expect(screen.queryByRole('columnheader',{name:'Órgão'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Gerar relatório'}));
 expect(screen.getByRole('columnheader',{name:'Órgão'})).toBeTruthy();
});

it('anexa automaticamente o XLSX na grid de histórico com autor e data',async()=>{
 render(<Relatorios chamados={data()} abrir={()=>{}} area="Setorial"/>);
 fireEvent.change(screen.getByLabelText('Data inicial'),{target:{value:'2026-12-01'}});fireEvent.change(screen.getByLabelText('Data final'),{target:{value:'2026-12-02'}});
 fireEvent.click(screen.getByRole('button',{name:'Gerar relatório'}));
 await waitFor(()=>expect(screen.getAllByRole('button',{name:/Baixar solicitacoes-/}).length).toBeGreaterThan(0));
 const table=screen.getByRole('table',{name:'Histórico de relatórios gerados'});
 expect(table.textContent).toContain('ROBERTO JUNIOR');expect(table.textContent).toContain('Setorial');expect(table.textContent).toContain('Excel');
});