import ExcelJS from "exceljs";
import {
  FAIXAS_VENCIMENTO,
  distribuicaoPorOrgao,
  indicadoresFeriasVencer,
  type LinhaFeriasVencer,
} from "./feriasVencerModel";

// Mesmo padrão do Exportar Excel do Dashboard do Ingresso (exportarDashboardIngresso.ts).

const dataBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

export function criarExcelFeriasVencer(linhas: readonly LinhaFeriasVencer[], filtros: [string, string][]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SIGEP";

  function planilha(nome: string, cabecalhos: string[], dados: (string | number)[][]) {
    const sheet = workbook.addWorksheet(nome);
    sheet.mergeCells(1, 1, 1, cabecalhos.length);
    sheet.getCell(1, 1).value = nome;
    sheet.getCell(1, 1).font = { bold: true, size: 16, color: { argb: "FF083B66" } };
    sheet.addRow(["Filtros aplicados"]);
    filtros.forEach((f) => sheet.addRow(f));
    sheet.addRow(["Período concessivo: 12 meses após o fim do período aquisitivo."]);
    sheet.addRow([]);
    const header = sheet.addRow(cabecalhos);
    header.height = 30;
    header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF083B66" } };
      cell.alignment = { vertical: "middle", wrapText: true };
    });
    dados.forEach((linha) => sheet.addRow(linha).eachCell((cell) => { if (typeof cell.value === "number") cell.numFmt = "0"; }));
    sheet.autoFilter = { from: { row: header.number, column: 1 }, to: { row: header.number, column: cabecalhos.length } };
    sheet.views = [{ state: "frozen", ySplit: header.number }];
    cabecalhos.forEach((titulo, i) => {
      sheet.getColumn(i + 1).width = Math.min(60, Math.max(18, titulo.length + 2, ...dados.map((l) => String(l[i] ?? "").length + 2)));
    });
  }

  const ind = indicadoresFeriasVencer(linhas);
  planilha("Resumo Geral", ["Indicador / Prazo", "Servidores", "Dias sem agendamento"], [
    ["Total", ind.servidores, ind.diasSemAgendamento],
    ...FAIXAS_VENCIMENTO.map((f) => [f.rotulo, ind.porFaixa[f.valor].servidores, ind.porFaixa[f.valor].dias]),
    ["Dias em risco (vencidos e até 90 dias)", "", ind.diasEmRisco],
    ["Servidores com acúmulo de períodos", ind.servidoresComAcumulo, ""],
  ]);
  const rotulo = Object.fromEntries(FAIXAS_VENCIMENTO.map((f) => [f.valor, f.rotulo]));
  planilha("Servidores", ["Matrícula", "Servidor", "Cargo", "Tipo de vínculo", "Órgão", "Setor", "Período aquisitivo", "Fim do concessivo", "Prazo", "Dias para vencer", "Saldo do período", "Dias já lançados", "Saldo sem agendamento"],
    linhas.map((l) => [
      l.matricula, l.nome, l.cargo, l.tipoVinculo, l.orgao, l.setor,
      `${dataBr(l.periodoAquisitivoInicio)} a ${dataBr(l.periodoAquisitivoFim)}`, dataBr(l.fimConcessivo),
      rotulo[l.faixa], l.diasParaVencer, l.saldoPeriodo, l.diasLancados, l.saldoSemAgendamento,
    ]));
  planilha("Por Órgão", ["Órgão", ...FAIXAS_VENCIMENTO.map((f) => f.rotulo), "Períodos", "Dias sem agendamento"],
    distribuicaoPorOrgao(linhas).map((o) => [o.orgao, ...FAIXAS_VENCIMENTO.map((f) => o.faixas[f.valor]), o.total, o.dias]));
  return workbook;
}

export async function exportarDashboardFeriasVencer(linhas: readonly LinhaFeriasVencer[], filtros: [string, string][]) {
  const buffer = await criarExcelFeriasVencer(linhas, filtros).xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(buffer as ArrayBuffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const data = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Cuiaba", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  link.href = url;
  link.download = `SIGEP_Dashboard_Ferias_a_Vencer_${data}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
