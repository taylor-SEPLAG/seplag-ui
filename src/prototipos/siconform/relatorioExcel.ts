export async function gerarPlanilhaRelatorio(colunas:string[],linhas:string[][],metadados:string[][]):Promise<Uint8Array> {
 if(!colunas.length)throw new Error('Selecione ao menos uma coluna.');
 const {default:ExcelJS}=await import('exceljs');const workbook=new ExcelJS.Workbook();
 const sheet=workbook.addWorksheet('Solicitações');metadados.forEach(row=>sheet.addRow(row));
 const headerRow=metadados.length+1;
 sheet.addTable({name:'Solicitacoes',ref:'A'+headerRow,headerRow:true,totalsRow:false,style:{theme:'TableStyleMedium2',showRowStripes:true},columns:colunas.map(name=>({name,filterButton:true})),rows:linhas});
 sheet.views=[{state:'frozen',ySplit:headerRow}];
 sheet.autoFilter={from:{row:headerRow,column:1},to:{row:headerRow+linhas.length,column:colunas.length}};
 sheet.getRow(headerRow).font={bold:true};sheet.columns.forEach((column,index)=>{column.width=colunas[index]==='Assunto'?45:24;});
 const buffer=await workbook.xlsx.writeBuffer();return Uint8Array.from(new Uint8Array(buffer));
}
