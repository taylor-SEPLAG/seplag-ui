import { saldoRemanescenteValido } from "./regrasFerias";
import { cabeEmPadraoParcelamento } from "./regrasAgendamento";

export type TipoVinculoRecesso = "RESIDENTE" | "ESTAGIARIO";

export interface SolicitacaoRecessoInput {
  tipo_vinculo: TipoVinculoRecesso;
  data_inicio_contrato: string;
  data_fim_contrato: string;
  data_solicitacao: string;
  data_inicio_recesso: string;
  quantidade_dias_solicitados: number;
  numero_parcela: number;
  saldo_dias_disponivel: number;
  /** Dias das etapas anteriores do mesmo período (já agendadas + adicionadas antes desta). Usado
   * no Estagiário para conferir se o conjunto cabe num padrão (1x30, 3x10, 2x15, 10+20/20+10). */
  dias_parcelas_anteriores?: number[];
}

export interface ResultadoValidacaoRecesso {
  sucesso: boolean;
  erro_codigo: string;
  mensagem: string;
}

export const CodigoErroRecesso = {
  VINCULO_INVALIDO: "VINCULO_INVALIDO",
  CARENCIA_PERIODO_AQUISITIVO: "CARENCIA_PERIODO_AQUISITIVO",
  ANTECEDENCIA_INSUFICIENTE: "ANTECEDENCIA_INSUFICIENTE",
  PARCELA_ABAIXO_DO_MINIMO: "PARCELA_ABAIXO_DO_MINIMO",
  PARCELA_ACIMA_DO_MAXIMO: "PARCELA_ACIMA_DO_MAXIMO",
  NUMERO_PARCELA_INVALIDO: "NUMERO_PARCELA_INVALIDO",
  PARCELAMENTO_MAXIMO_EXCEDIDO: "PARCELAMENTO_MAXIMO_EXCEDIDO",
  SALDO_INSUFICIENTE: "SALDO_INSUFICIENTE",
  LIMITE_CONTRATO_EXCEDIDO: "LIMITE_CONTRATO_EXCEDIDO",
  COMBINACAO_NAO_PERMITIDA: "COMBINACAO_NAO_PERMITIDA",
} as const;

// --- Regras do Residente (Lei nº 15.400/2026, Decreto nº 704/2024 e IN 002/2024/SEPLAG) ---
const RESIDENTE_MESES_CARENCIA = 12;
const RESIDENTE_ANTECEDENCIA_MINIMA = 15;
const RESIDENTE_DIAS_MIN_PARCELA = 10;
const RESIDENTE_DIAS_MAX_PARCELA = 30;
const RESIDENTE_PARCELAS_MAXIMAS = 3;

// --- Regras do Estagiário (Lei nº 11.788/2008 e IN 007/2022/SEPLAG) ---
const ESTAGIARIO_MESES_CARENCIA = 6; // 6 meses ininterruptos de estágio
export const ESTAGIARIO_ANTECEDENCIA_MINIMA = 15; // dias corridos
const ESTAGIARIO_DIAS_MIN_PARCELA = 10;
const ESTAGIARIO_DIAS_MAX_PARCELA = 30;
const ESTAGIARIO_DIAS_SALDO_POR_MES = 2.5;
const ESTAGIARIO_SALDO_MAXIMO_ANO = 30;

/** Meses completos de estágio entre o início do contrato e a data de referência (calendário). */
function mesesCompletos(inicioIso: string, referenciaIso: string): number {
  let meses = 0;
  while (adicionarMeses(inicioIso, meses + 1).getTime() <= paraData(referenciaIso).getTime()) meses += 1;
  return meses;
}

/** Saldo proporcional exato do Estagiário: 2,5 dias por mês completo de estágio, até 30 dias por
 * ano, sem arredondamento (ex.: 7 meses → 17,5 dias). */
export function saldoProporcionalEstagiario(inicioContratoIso: string, referenciaIso: string): number {
  if (!inicioContratoIso || !referenciaIso) return 0;
  return Math.min(mesesCompletos(inicioContratoIso, referenciaIso) * ESTAGIARIO_DIAS_SALDO_POR_MES, ESTAGIARIO_SALDO_MAXIMO_ANO);
}

/** Durações que o Estagiário ainda pode escolher: 10/15/20/30 dias inteiros, dentro do saldo
 * restante (pode ser fracionado) e cabendo num padrão com as etapas anteriores (até 3). */
export function duracoesRecessoEstagiario(saldoRestante: number, diasAnteriores: readonly number[] = []): number[] {
  return [30, 20, 15, 10].filter((d) => d <= saldoRestante && cabeEmPadraoParcelamento([...diasAnteriores, d]));
}

/** Exibe dias com decimal quando houver fração (17,5); inteiro sem casas (15). */
export function formatarDiasRecesso(dias: number): string {
  return dias.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

// Blocos de parcela válidos para os dois vínculos — nenhum deles aceita valor contínuo;
// o parcelamento precisa fechar em 10, 15, 20 ou 30 dias (ex.: 10+10+10, 15+15, 10+20).
const BLOCOS_PARCELA_PERMITIDOS = [10, 15, 20, 30] as const;

function paraData(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

function diasEntre(inicioIso: string, fimIso: string): number {
  return Math.round((paraData(fimIso).getTime() - paraData(inicioIso).getTime()) / 86_400_000);
}

function adicionarMeses(iso: string, meses: number): Date {
  const data = paraData(iso);
  data.setMonth(data.getMonth() + meses);
  return data;
}

function calcularFimRecesso(dataInicioRecesso: string, quantidadeDias: number): Date {
  const fim = paraData(dataInicioRecesso);
  fim.setDate(fim.getDate() + (quantidadeDias - 1));
  return fim;
}

function sucesso(): ResultadoValidacaoRecesso {
  return { sucesso: true, erro_codigo: "", mensagem: "Solicitação de recesso válida." };
}

function falha(erro_codigo: string, mensagem: string): ResultadoValidacaoRecesso {
  return { sucesso: false, erro_codigo, mensagem };
}

function validarLimiteContrato(
  dataInicioRecesso: string,
  quantidadeDias: number,
  dataFimContrato: string,
): ResultadoValidacaoRecesso | null {
  const fimRecesso = calcularFimRecesso(dataInicioRecesso, quantidadeDias);
  if (fimRecesso.getTime() > paraData(dataFimContrato).getTime()) {
    return falha(
      CodigoErroRecesso.LIMITE_CONTRATO_EXCEDIDO,
      `O recesso terminaria em ${fimRecesso.toISOString().slice(0, 10)}, após o fim do contrato ` +
      `(${dataFimContrato}).`,
    );
  }
  return null;
}

function validarResidente(input: SolicitacaoRecessoInput): ResultadoValidacaoRecesso {
  const {
    data_inicio_contrato,
    data_fim_contrato,
    data_solicitacao,
    data_inicio_recesso,
    quantidade_dias_solicitados,
    numero_parcela,
    saldo_dias_disponivel,
  } = input;

  // 1. Carência do período aquisitivo: 12 meses corridos, sem proporcionalidade.
  const marcoCarencia = adicionarMeses(data_inicio_contrato, RESIDENTE_MESES_CARENCIA);
  if (paraData(data_inicio_recesso).getTime() < marcoCarencia.getTime()) {
    return falha(
      CodigoErroRecesso.CARENCIA_PERIODO_AQUISITIVO,
      `O residente só pode gozar recesso a partir de ${marcoCarencia.toISOString().slice(0, 10)} ` +
      `(12 meses após o início do contrato em ${data_inicio_contrato}). O direito não é proporcional.`,
    );
  }

  // 2. Antecedência (IN 002/2024/SEPLAG): 15 dias para qualquer parcela (1ª, 2ª ou 3ª).
  const antecedenciaMinima = RESIDENTE_ANTECEDENCIA_MINIMA;
  const antecedenciaInformada = diasEntre(data_solicitacao, data_inicio_recesso);
  if (antecedenciaInformada < antecedenciaMinima) {
    return falha(
      CodigoErroRecesso.ANTECEDENCIA_INSUFICIENTE,
      `A solicitação precisa de no mínimo ${antecedenciaMinima} dias de antecedência ` +
      `(informados: ${antecedenciaInformada} dias).`,
    );
  }

  // 3. Tamanho da parcela: 10 a 30 dias.
  if (quantidade_dias_solicitados < RESIDENTE_DIAS_MIN_PARCELA) {
    return falha(
      CodigoErroRecesso.PARCELA_ABAIXO_DO_MINIMO,
      `A quantidade de dias (${quantidade_dias_solicitados}) é menor que o mínimo permitido ` +
      `por parcela (${RESIDENTE_DIAS_MIN_PARCELA} dias).`,
    );
  }
  if (quantidade_dias_solicitados > RESIDENTE_DIAS_MAX_PARCELA) {
    return falha(
      CodigoErroRecesso.PARCELA_ACIMA_DO_MAXIMO,
      `A quantidade de dias (${quantidade_dias_solicitados}) excede o máximo permitido ` +
      `por parcela (${RESIDENTE_DIAS_MAX_PARCELA} dias).`,
    );
  }

  // 4. Parcelamento máximo: até 3 parcelas.
  if (numero_parcela < 1) {
    return falha(CodigoErroRecesso.NUMERO_PARCELA_INVALIDO, "O número da parcela precisa ser 1, 2 ou 3.");
  }
  if (numero_parcela > RESIDENTE_PARCELAS_MAXIMAS) {
    return falha(
      CodigoErroRecesso.PARCELAMENTO_MAXIMO_EXCEDIDO,
      `O recesso do residente é parcelável em no máximo ${RESIDENTE_PARCELAS_MAXIMAS} etapas ` +
      `(parcela informada: ${numero_parcela}).`,
    );
  }

  // 5. Saldo disponível e limite do contrato.
  if (quantidade_dias_solicitados > saldo_dias_disponivel) {
    return falha(
      CodigoErroRecesso.SALDO_INSUFICIENTE,
      `A quantidade solicitada (${quantidade_dias_solicitados} dias) excede o saldo disponível ` +
      `(${saldo_dias_disponivel} dias).`,
    );
  }
  const erroContrato = validarLimiteContrato(data_inicio_recesso, quantidade_dias_solicitados, data_fim_contrato);
  if (erroContrato) return erroContrato;

  return sucesso();
}

function validarEstagiario(input: SolicitacaoRecessoInput): ResultadoValidacaoRecesso {
  const {
    data_inicio_contrato,
    data_fim_contrato,
    data_solicitacao,
    data_inicio_recesso,
    quantidade_dias_solicitados,
    saldo_dias_disponivel,
  } = input;

  // 1. Carência: 6 meses ininterruptos de estágio.
  const marcoCarencia = adicionarMeses(data_inicio_contrato, ESTAGIARIO_MESES_CARENCIA);
  if (paraData(data_inicio_recesso).getTime() < marcoCarencia.getTime()) {
    return falha(CodigoErroRecesso.CARENCIA_PERIODO_AQUISITIVO,
      `O estagiário só pode usufruir recesso após 6 meses ininterruptos de estágio, a partir de ${marcoCarencia.toISOString().slice(0, 10)}.`);
  }
  // Saldo proporcional exato (2,5 dias por mês completo, até 30 por ano), sem arredondamento.
  const mesesDecorridos = mesesCompletos(data_inicio_contrato, data_inicio_recesso);
  const saldoProporcional = saldoProporcionalEstagiario(data_inicio_contrato, data_inicio_recesso);

  // 2. Antecedência mínima de 15 dias corridos para qualquer parcela.
  const antecedenciaInformada = diasEntre(data_solicitacao, data_inicio_recesso);
  if (antecedenciaInformada < ESTAGIARIO_ANTECEDENCIA_MINIMA) {
    return falha(
      CodigoErroRecesso.ANTECEDENCIA_INSUFICIENTE,
      `A solicitação precisa de no mínimo ${ESTAGIARIO_ANTECEDENCIA_MINIMA} dias de antecedência ` +
      `(informados: ${antecedenciaInformada} dias).`,
    );
  }

  // 3. Tamanho da parcela: blocos de 10, 15, 20 ou 30 dias (já filtrado pelo guard comum em
  // validarSolicitacaoRecesso); min/max mantidos aqui como segunda camada de defesa.
  if (quantidade_dias_solicitados < ESTAGIARIO_DIAS_MIN_PARCELA) {
    return falha(
      CodigoErroRecesso.PARCELA_ABAIXO_DO_MINIMO,
      `A quantidade de dias (${quantidade_dias_solicitados}) é menor que o mínimo permitido ` +
      `por parcela (${ESTAGIARIO_DIAS_MIN_PARCELA} dias).`,
    );
  }
  if (quantidade_dias_solicitados > ESTAGIARIO_DIAS_MAX_PARCELA) {
    return falha(
      CodigoErroRecesso.PARCELA_ACIMA_DO_MAXIMO,
      `A quantidade de dias (${quantidade_dias_solicitados}) excede o máximo permitido ` +
      `por parcela (${ESTAGIARIO_DIAS_MAX_PARCELA} dias).`,
    );
  }

  // 4. Saldo proporcional: não pode exceder nem o saldo calculado pelo tempo decorrido,
  // nem o saldo_dias_disponivel registrado na base.
  const saldoEfetivo = Math.min(saldoProporcional, saldo_dias_disponivel);
  if (quantidade_dias_solicitados > saldoEfetivo) {
    return falha(
      CodigoErroRecesso.SALDO_INSUFICIENTE,
      `A quantidade solicitada (${quantidade_dias_solicitados} dias) excede o saldo disponível ` +
      `(${formatarDiasRecesso(saldoEfetivo)} dias, calculado a partir de ${mesesDecorridos} mês(es) de estágio e do saldo ` +
      `registrado de ${formatarDiasRecesso(saldo_dias_disponivel)} dias).`,
    );
  }

  // 4b. Padrões de parcelamento (1x30, 3x10, 2x15, 10+20/20+10), até 3 etapas. A sobra do saldo
  // não é conferida: pode ser qualquer valor, inclusive fracionado (ex.: 7,5 dias).
  const diasConjunto = [...(input.dias_parcelas_anteriores ?? []), quantidade_dias_solicitados];
  if (diasConjunto.length > 3) {
    return falha(CodigoErroRecesso.PARCELAMENTO_MAXIMO_EXCEDIDO, "O recesso do estagiário é parcelável em no máximo 3 etapas.");
  }
  if (!cabeEmPadraoParcelamento(diasConjunto)) {
    return falha(
      CodigoErroRecesso.COMBINACAO_NAO_PERMITIDA,
      `Combinação de etapas fora dos padrões permitidos (1x30, 3x10, 2x15, 10+20 ou 20+10): ${diasConjunto.join(" + ")} dias.`,
    );
  }

  // 5. Limite do contrato.
  const erroContrato = validarLimiteContrato(data_inicio_recesso, quantidade_dias_solicitados, data_fim_contrato);
  if (erroContrato) return erroContrato;

  return sucesso();
}

/**
 * Valida uma solicitação de recesso remunerado, aplicando as regras de negócio específicas
 * para RESIDENTE (Lei nº 15.400/2026) ou ESTAGIÁRIO (Lei nº 11.788/2008).
 */
export function validarSolicitacaoRecesso(input: SolicitacaoRecessoInput): ResultadoValidacaoRecesso {
  // Residente e Estagiário usam os mesmos blocos fechados de parcela — nenhum valor contínuo.
  if (!(BLOCOS_PARCELA_PERMITIDOS as readonly number[]).includes(input.quantidade_dias_solicitados)) {
    return falha(
      input.quantidade_dias_solicitados > 30 ? CodigoErroRecesso.PARCELA_ACIMA_DO_MAXIMO : CodigoErroRecesso.PARCELA_ABAIXO_DO_MINIMO,
      'Selecione blocos de 10, 15 ou 20 dias, ou integral de 30 dias.',
    );
  }
  const saldoRemanescente = input.saldo_dias_disponivel - input.quantidade_dias_solicitados;
  if (input.tipo_vinculo === "RESIDENTE") {
    // US302 RN007: o Residente usa a regra geral — saldo remanescente 0 ou de no mínimo 10 dias.
    if (saldoRemanescente >= 0 && !saldoRemanescenteValido(saldoRemanescente)) {
      return falha(
        CodigoErroRecesso.SALDO_INSUFICIENTE,
        `Deixaria saldo remanescente de ${saldoRemanescente} dias; o saldo restante deve ser 0 ou de no mínimo 10 dias.`,
      );
    }
  }
  // Estagiário: a sobra do saldo não é conferida (pode ser qualquer valor, inclusive fracionado).
  if (input.tipo_vinculo === "RESIDENTE") return validarResidente(input);
  if (input.tipo_vinculo === "ESTAGIARIO") return validarEstagiario(input);
  return falha(
    CodigoErroRecesso.VINCULO_INVALIDO,
    `Tipo de vínculo "${String(input.tipo_vinculo)}" não suportado. Use RESIDENTE ou ESTAGIARIO.`,
  );
}
