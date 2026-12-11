import type { FeriasRegistro } from "./FeriasPages";
import type { ServidorMock } from "./servidoresFeriasMock";
import { calcularAlertaConcessivo } from "./regrasAgendamento";

// Dashboard de Férias a Vencer — regras puras (sem React), testadas em feriasVencer.test.ts.
// Período concessivo = 12 meses após o fim do período aquisitivo (US303 RN017). Entra no painel todo
// período aquisitivo já completado que ainda tem saldo sem agendamento.

export type FaixaVencimento = "VENCIDO" | "ATE_30" | "ATE_60" | "ATE_90" | "ACIMA_90";

export const FAIXAS_VENCIMENTO: readonly { valor: FaixaVencimento; rotulo: string }[] = [
  { valor: "VENCIDO", rotulo: "Vencido" },
  { valor: "ATE_30", rotulo: "Vence em até 30 dias" },
  { valor: "ATE_60", rotulo: "Vence em 31 a 60 dias" },
  { valor: "ATE_90", rotulo: "Vence em 61 a 90 dias" },
  { valor: "ACIMA_90", rotulo: "Vence em mais de 90 dias" },
];

export interface LinhaFeriasVencer {
  id: string;
  matricula: string;
  nome: string;
  orgao: string;
  setor: string;
  cargo: string;
  tipoVinculo: string;
  periodoAquisitivoInicio: string;
  periodoAquisitivoFim: string;
  fimConcessivo: string;
  /** Dias corridos até o fim do concessivo (negativo = já vencido). */
  diasParaVencer: number;
  /** Direito do período aquisitivo. */
  saldoPeriodo: number;
  /** Dias já lançados (agendados, em validação ou usufruídos) no período. */
  diasLancados: number;
  /** Dias que ainda não têm agendamento. */
  saldoSemAgendamento: number;
  faixa: FaixaVencimento;
}

/** Recesso (Residente Técnico e Estagiário) não é férias e não entra no painel. */
const VINCULOS_COM_FERIAS = new Set(["Efetivo", "Comissionado", "Contrato Temporário"]);
/** Situações que não consomem o saldo do período (mesma regra da seleção do período mais antigo). */
const SITUACOES_SEM_CONSUMO = new Set(["REPROVADO", "PRAZO EXPIRADO", "SUSPENSO"]);

export function faixaVencimento(diasParaVencer: number): FaixaVencimento {
  if (diasParaVencer < 0) return "VENCIDO";
  if (diasParaVencer <= 30) return "ATE_30";
  if (diasParaVencer <= 60) return "ATE_60";
  if (diasParaVencer <= 90) return "ATE_90";
  return "ACIMA_90";
}

export function montarFeriasAVencer(
  servidores: readonly ServidorMock[],
  registros: readonly FeriasRegistro[],
  hoje: string,
): LinhaFeriasVencer[] {
  const linhas: LinhaFeriasVencer[] = [];
  for (const servidor of servidores) {
    if (!VINCULOS_COM_FERIAS.has(servidor.tipoVinculo)) continue;
    const periodos = servidor.periodos ?? [{ inicio: servidor.periodoAquisitivoInicio, fim: servidor.periodoAquisitivoFim, saldo: servidor.saldoDisponivel }];
    for (const periodo of periodos) {
      // US303 RN015: o período só está completado no dia seguinte ao fim.
      if (!periodo.fim || periodo.fim >= hoje) continue;
      const alerta = calcularAlertaConcessivo(periodo.fim, hoje);
      if (!alerta) continue;
      const diasLancados = registros
        .filter((r) =>
          r.matricula === servidor.matricula &&
          r.tipoVinculo === servidor.tipoVinculo &&
          r.orgao === servidor.orgao &&
          r.periodoAquisitivoInicio === periodo.inicio &&
          !SITUACOES_SEM_CONSUMO.has(r.situacao))
        .reduce((total, r) => total + r.parcelas.reduce((soma, p) => soma + p.dias, 0), 0);
      const saldoSemAgendamento = Math.max(0, periodo.saldo - diasLancados);
      if (saldoSemAgendamento === 0) continue;
      linhas.push({
        id: `${servidor.matricula}-${servidor.tipoVinculo}-${periodo.inicio}`,
        matricula: servidor.matricula,
        nome: servidor.nome,
        orgao: servidor.orgao,
        setor: servidor.setor,
        cargo: servidor.cargo,
        tipoVinculo: servidor.tipoVinculo,
        periodoAquisitivoInicio: periodo.inicio,
        periodoAquisitivoFim: periodo.fim,
        fimConcessivo: alerta.fimConcessivo,
        diasParaVencer: alerta.diasRestantes,
        saldoPeriodo: periodo.saldo,
        diasLancados,
        saldoSemAgendamento,
        faixa: faixaVencimento(alerta.diasRestantes),
      });
    }
  }
  // Mais urgente primeiro: os vencidos há mais tempo no topo.
  return linhas.sort((a, b) => a.diasParaVencer - b.diasParaVencer || a.nome.localeCompare(b.nome, "pt-BR"));
}

export interface FiltrosFeriasVencer {
  busca: string;
  orgao: string;
  tipoVinculo: string;
  /** Faixas de prazo marcadas (chips do topo). Vazio não é permitido pela tela. */
  faixas: FaixaVencimento[];
}

export const filtrosFeriasVencerVazios: FiltrosFeriasVencer = {
  busca: "", orgao: "", tipoVinculo: "", faixas: FAIXAS_VENCIMENTO.map((f) => f.valor),
};

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

/** Todos os indicadores, gráficos e tabelas respeitam o mesmo recorte (padrão do Dashboard de vagas). */
export function filtrarFeriasAVencer(linhas: readonly LinhaFeriasVencer[], f: FiltrosFeriasVencer): LinhaFeriasVencer[] {
  const termo = normalizar(f.busca.trim());
  return linhas.filter((l) =>
    f.faixas.includes(l.faixa) &&
    (!f.orgao || l.orgao === f.orgao) &&
    (!f.tipoVinculo || l.tipoVinculo === f.tipoVinculo) &&
    (!termo || normalizar(l.nome).includes(termo) || l.matricula.includes(termo)));
}

export interface IndicadoresFeriasVencer {
  porFaixa: Record<FaixaVencimento, { servidores: number; dias: number }>;
  /** Linhas (servidor + período aquisitivo) no recorte. */
  periodos: number;
  /** Servidores distintos (matrícula + vínculo) no recorte. */
  servidores: number;
  /** Total de dias sem agendamento no recorte. */
  diasSemAgendamento: number;
  /** Vencidos + até 90 dias. */
  diasEmRisco: number;
  /** Servidores com mais de um período aquisitivo com saldo (acúmulo). */
  servidoresComAcumulo: number;
}

export function indicadoresFeriasVencer(linhas: readonly LinhaFeriasVencer[]): IndicadoresFeriasVencer {
  const porFaixa = Object.fromEntries(FAIXAS_VENCIMENTO.map((f) => [f.valor, { servidores: 0, dias: 0 }])) as IndicadoresFeriasVencer["porFaixa"];
  const periodosPorServidor = new Map<string, number>();
  let diasSemAgendamento = 0;
  for (const l of linhas) {
    porFaixa[l.faixa].servidores += 1;
    porFaixa[l.faixa].dias += l.saldoSemAgendamento;
    diasSemAgendamento += l.saldoSemAgendamento;
    const chave = `${l.matricula}|${l.tipoVinculo}`;
    periodosPorServidor.set(chave, (periodosPorServidor.get(chave) ?? 0) + 1);
  }
  const diasEmRisco = porFaixa.VENCIDO.dias + porFaixa.ATE_30.dias + porFaixa.ATE_60.dias + porFaixa.ATE_90.dias;
  return {
    porFaixa,
    periodos: linhas.length,
    servidores: periodosPorServidor.size,
    diasSemAgendamento,
    diasEmRisco,
    servidoresComAcumulo: [...periodosPorServidor.values()].filter((n) => n > 1).length,
  };
}

/** Períodos e dias por órgão e faixa, para as barras e o resumo por órgão. */
export function distribuicaoPorOrgao(linhas: readonly LinhaFeriasVencer[]) {
  const mapa = new Map<string, { faixas: Record<FaixaVencimento, number>; dias: number }>();
  for (const l of linhas) {
    const atual = mapa.get(l.orgao) ?? { faixas: { VENCIDO: 0, ATE_30: 0, ATE_60: 0, ATE_90: 0, ACIMA_90: 0 }, dias: 0 };
    atual.faixas[l.faixa] += 1;
    atual.dias += l.saldoSemAgendamento;
    mapa.set(l.orgao, atual);
  }
  return [...mapa.entries()]
    .map(([orgao, { faixas, dias }]) => ({ orgao, faixas, dias, total: Object.values(faixas).reduce((s, n) => s + n, 0) }))
    .sort((a, b) => b.dias - a.dias || a.orgao.localeCompare(b.orgao, "pt-BR"));
}
