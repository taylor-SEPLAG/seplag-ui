import { describe, expect, it } from "vitest";
import {
  CodigoErroRecesso,
  duracoesRecessoEstagiario,
  formatarDiasRecesso,
  saldoProporcionalEstagiario,
  validarSolicitacaoRecesso,
  type SolicitacaoRecessoInput,
} from "./validarSolicitacaoRecesso";

const INICIO_CONTRATO = "2026-01-01";
/** Início do recesso após N meses completos de estágio (contrato iniciado em 01/01/2026). */
const inicioApos = (meses: number) => new Date(2026, meses, 1).toLocaleDateString("sv-SE");

function entrada(meses: number, overrides: Partial<SolicitacaoRecessoInput> = {}): SolicitacaoRecessoInput {
  const inicio = inicioApos(meses);
  const solicitacao = new Date(`${inicio}T00:00:00`);
  solicitacao.setDate(solicitacao.getDate() - 20);
  return {
    tipo_vinculo: "ESTAGIARIO",
    data_inicio_contrato: INICIO_CONTRATO,
    data_fim_contrato: "2028-12-31",
    data_solicitacao: solicitacao.toLocaleDateString("sv-SE"),
    data_inicio_recesso: inicio,
    quantidade_dias_solicitados: 10,
    numero_parcela: 1,
    saldo_dias_disponivel: 30,
    ...overrides,
  };
}

describe("Estagiário — saldo proporcional exato (2,5 dias/mês, até 30/ano)", () => {
  it.each([
    [6, 15],
    [7, 17.5],
    [10, 25],
    [12, 30],
    [14, 30], // limite de 30 por ano
  ])("%i meses completos → %s dias", (meses, saldo) => {
    expect(saldoProporcionalEstagiario(INICIO_CONTRATO, inicioApos(meses))).toBe(saldo);
  });

  it("conta só meses completos e não arredonda", () => {
    expect(saldoProporcionalEstagiario("2026-01-01", "2026-07-31")).toBe(15); // 6 meses e 30 dias
    expect(saldoProporcionalEstagiario("2026-01-01", "2026-08-01")).toBe(17.5);
  });

  it("exibe o saldo com decimal quando fracionado", () => {
    expect(formatarDiasRecesso(17.5)).toBe("17,5");
    expect(formatarDiasRecesso(7.5)).toBe("7,5");
    expect(formatarDiasRecesso(15)).toBe("15");
  });
});

describe("Estagiário — durações e padrões (sobra livre, inclusive fracionada)", () => {
  // [saldo, etapas anteriores, durações que ainda podem ser escolhidas]
  it.each<[number, number[], number[]]>([
    // Saldo 15
    [15, [], [15, 10]],
    [5, [10], []], // 15 − 10: sobra 5 é permitida, não há mais duração que caiba
    [0, [15], []],
    // Saldo 17,5
    [17.5, [], [15, 10]],
    [7.5, [10], []], // sobra 7,5
    [2.5, [15], []], // sobra 2,5
    // Saldo 25
    [25, [], [20, 15, 10]],
    [15, [10], [10]], // 10+15 não é padrão; 10+10 cabe em 3x10
    [5, [10, 10], []], // sobra 5
    [10, [15], []], // 15+10 não é padrão; sobra 10
    [5, [20], []],
    // Saldo 30
    [30, [], [30, 20, 15, 10]],
    [20, [10], [20, 10]],
    [10, [10, 10], [10]],
    [15, [15], [15]],
    [10, [20], [10]],
    [0, [10, 10, 10], []],
  ])("saldo restante %s após %j → %j", (saldoRestante, anteriores, esperado) => {
    expect(duracoesRecessoEstagiario(saldoRestante, anteriores)).toEqual(esperado);
  });
});

describe("Estagiário — validarSolicitacaoRecesso", () => {
  it("saldo 15: 10 dias é válido mesmo deixando sobra de 5", () => {
    expect(validarSolicitacaoRecesso(entrada(6, { quantidade_dias_solicitados: 10 })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(6, { quantidade_dias_solicitados: 15 })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(6, { quantidade_dias_solicitados: 20 })).erro_codigo).toBe(CodigoErroRecesso.SALDO_INSUFICIENTE);
  });

  it("saldo 17,5: aceita 10 e 15; 20 excede e a mensagem mostra o decimal", () => {
    expect(validarSolicitacaoRecesso(entrada(7, { quantidade_dias_solicitados: 10 })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(7, { quantidade_dias_solicitados: 15 })).sucesso).toBe(true);
    const r = validarSolicitacaoRecesso(entrada(7, { quantidade_dias_solicitados: 20 }));
    expect(r.erro_codigo).toBe(CodigoErroRecesso.SALDO_INSUFICIENTE);
    expect(r.mensagem).toContain("17,5 dias");
  });

  it("saldo 25: 10+10 é válido; 10+15 e 15+10 ficam fora dos padrões", () => {
    expect(validarSolicitacaoRecesso(entrada(10, { quantidade_dias_solicitados: 10, dias_parcelas_anteriores: [10] })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(10, { quantidade_dias_solicitados: 15, dias_parcelas_anteriores: [10] })).erro_codigo)
      .toBe(CodigoErroRecesso.COMBINACAO_NAO_PERMITIDA);
    expect(validarSolicitacaoRecesso(entrada(10, { quantidade_dias_solicitados: 10, dias_parcelas_anteriores: [15] })).erro_codigo)
      .toBe(CodigoErroRecesso.COMBINACAO_NAO_PERMITIDA);
  });

  it("saldo 30: 1x30, 3x10, 2x15 e 10+20/20+10 são válidos; quarta etapa é bloqueada", () => {
    expect(validarSolicitacaoRecesso(entrada(12, { quantidade_dias_solicitados: 30 })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(12, { quantidade_dias_solicitados: 10, dias_parcelas_anteriores: [10, 10] })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(12, { quantidade_dias_solicitados: 15, dias_parcelas_anteriores: [15] })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(12, { quantidade_dias_solicitados: 10, dias_parcelas_anteriores: [20] })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(12, { quantidade_dias_solicitados: 20, dias_parcelas_anteriores: [10] })).sucesso).toBe(true);
    expect(validarSolicitacaoRecesso(entrada(12, { quantidade_dias_solicitados: 10, dias_parcelas_anteriores: [10, 10, 10] })).erro_codigo)
      .toBe(CodigoErroRecesso.PARCELAMENTO_MAXIMO_EXCEDIDO);
  });

  it("durações fora de 10/15/20/30 são recusadas", () => {
    expect(validarSolicitacaoRecesso(entrada(7, { quantidade_dias_solicitados: 17 })).sucesso).toBe(false);
  });

  it("carência de 6 meses ininterruptos", () => {
    expect(validarSolicitacaoRecesso(entrada(6, { data_inicio_recesso: "2026-06-30" })).erro_codigo)
      .toBe(CodigoErroRecesso.CARENCIA_PERIODO_AQUISITIVO);
    expect(validarSolicitacaoRecesso(entrada(6)).sucesso).toBe(true); // 01/07/2026
  });

  it("antecedência mínima de 15 dias corridos", () => {
    expect(validarSolicitacaoRecesso(entrada(6, { data_solicitacao: "2026-06-17" })).erro_codigo) // 14 dias
      .toBe(CodigoErroRecesso.ANTECEDENCIA_INSUFICIENTE);
    expect(validarSolicitacaoRecesso(entrada(6, { data_solicitacao: "2026-06-16" })).sucesso).toBe(true); // 15 dias
  });
});
