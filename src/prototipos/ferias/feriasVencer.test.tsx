// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { FeriasRegistro } from "./FeriasPages";
import type { ServidorMock } from "./servidoresFeriasMock";
import { DashboardFeriasVencerPage } from "./DashboardFeriasVencerPage";
import {
  distribuicaoPorOrgao,
  faixaVencimento,
  filtrarFeriasAVencer,
  filtrosFeriasVencerVazios,
  indicadoresFeriasVencer,
  montarFeriasAVencer,
} from "./feriasVencerModel";
import { menuGestaoPessoas } from "../PrototiposPage";

afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear(); });

const HOJE = "2026-12-01";
function servidor(matricula: string, fim: string, extra: Partial<ServidorMock> = {}): ServidorMock {
  return {
    matricula, nome: `Servidor ${matricula}`, orgao: "SEPLAG/MT", setor: "GABINETE", cargo: "Analista",
    tipoVinculo: "Efetivo", cargoGestao: false, periodoAquisitivoInicio: "2024-01-01", periodoAquisitivoFim: fim,
    saldoDisponivel: 30, ...extra,
  };
}
function registro(matricula: string, dias: number, extra: Partial<FeriasRegistro> = {}): FeriasRegistro {
  return {
    matricula, orgao: "SEPLAG/MT", tipoVinculo: "Efetivo", periodoAquisitivoInicio: "2024-01-01", situacao: "EM ABERTO",
    parcelas: [{ id: 1, inicio: "2027-02-01", fim: "2027-02-10", dias }], ...extra,
  } as FeriasRegistro;
}

describe("faixas de vencimento", () => {
  it.each([[-1, "VENCIDO"], [0, "ATE_30"], [30, "ATE_30"], [31, "ATE_60"], [60, "ATE_60"], [61, "ATE_90"], [90, "ATE_90"], [91, "ACIMA_90"]] as const)(
    "%i dias → %s", (dias, faixa) => expect(faixaVencimento(dias)).toBe(faixa));
});

describe("montarFeriasAVencer", () => {
  it("calcula o fim do concessivo 12 meses após o fim do aquisitivo e ordena pelo mais urgente", () => {
    const linhas = montarFeriasAVencer([
      servidor("1", "2025-12-31"), // concessivo 31/12/2026 → 30 dias
      servidor("2", "2025-08-31"), // concessivo 31/08/2026 → vencido
      servidor("3", "2026-01-14"), // concessivo 14/01/2027 → 44 dias
    ], [], HOJE);
    expect(linhas.map((l) => [l.matricula, l.fimConcessivo, l.faixa])).toEqual([
      ["2", "2026-08-31", "VENCIDO"],
      ["1", "2026-12-31", "ATE_30"],
      ["3", "2027-01-14", "ATE_60"],
    ]);
    expect(linhas[1].diasParaVencer).toBe(30);
  });

  it("desconta os dias já lançados e some com quem não tem saldo sem agendamento", () => {
    const linhas = montarFeriasAVencer(
      [servidor("1", "2025-12-31"), servidor("2", "2025-12-31")],
      [registro("1", 10), registro("2", 30)],
      HOJE,
    );
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ matricula: "1", diasLancados: 10, saldoSemAgendamento: 20 });
  });

  it("não desconta lançamentos reprovados, expirados ou de outro período", () => {
    const linhas = montarFeriasAVencer([servidor("1", "2025-12-31")], [
      registro("1", 10, { situacao: "REPROVADO" }),
      registro("1", 10, { situacao: "PRAZO EXPIRADO" }),
      registro("1", 10, { periodoAquisitivoInicio: "2025-01-01" }),
    ], HOJE);
    expect(linhas[0].saldoSemAgendamento).toBe(30);
  });

  it("ignora período aquisitivo em curso ou sem fim, e Residente/Estagiário (recesso)", () => {
    const linhas = montarFeriasAVencer([
      servidor("1", "2026-12-01"), // fim hoje: ainda em curso (RN015)
      servidor("2", ""),
      servidor("3", "2025-12-31", { tipoVinculo: "Estagiário" }),
      servidor("4", "2025-12-31", { tipoVinculo: "Residente Técnico" }),
      servidor("5", "2025-12-31", { tipoVinculo: "Contrato Temporário" }),
    ], [], HOJE);
    expect(linhas.map((l) => l.matricula)).toEqual(["5"]);
  });

  it("considera cada período aquisitivo com saldo do servidor", () => {
    const linhas = montarFeriasAVencer([servidor("1", "", {
      periodos: [{ inicio: "2024-08-11", fim: "2025-08-10", saldo: 20 }, { inicio: "2025-08-11", fim: "2026-08-10", saldo: 30 }],
    })], [], HOJE);
    expect(linhas.map((l) => [l.periodoAquisitivoFim, l.faixa, l.saldoSemAgendamento])).toEqual([
      ["2025-08-10", "VENCIDO", 20],
      ["2026-08-10", "ACIMA_90", 30],
    ]);
  });
});

describe("indicadores e filtros", () => {
  const linhas = montarFeriasAVencer([
    servidor("1", "2025-08-31"),
    servidor("2", "2025-12-31", { orgao: "SEDUC/MT" }),
    servidor("3", "2025-12-31", { saldoDisponivel: 20 }),
    servidor("4", "2026-06-30"),
  ], [], HOJE);

  it("conta servidores e dias por faixa; dias em risco somam vencidos e até 90 dias", () => {
    const ind = indicadoresFeriasVencer(linhas);
    expect(ind.porFaixa.VENCIDO).toEqual({ servidores: 1, dias: 30 });
    expect(ind.porFaixa.ATE_30).toEqual({ servidores: 2, dias: 50 });
    expect(ind.porFaixa.ACIMA_90).toEqual({ servidores: 1, dias: 30 });
    expect(ind.diasEmRisco).toBe(80);
    expect(ind.diasSemAgendamento).toBe(110);
    expect(ind.servidores).toBe(4);
  });

  it("conta como acúmulo o servidor com mais de um período com saldo", () => {
    const acumulo = montarFeriasAVencer([servidor("9", "", {
      periodos: [{ inicio: "2023-01-01", fim: "2023-12-31", saldo: 30 }, { inicio: "2024-01-01", fim: "2024-12-31", saldo: 30 }],
    })], [], HOJE);
    expect(indicadoresFeriasVencer(acumulo)).toMatchObject({ periodos: 2, servidores: 1, servidoresComAcumulo: 1 });
  });

  it("filtra por órgão, prazos marcados e busca sem acento", () => {
    expect(filtrarFeriasAVencer(linhas, { ...filtrosFeriasVencerVazios, orgao: "SEDUC/MT" }).map((l) => l.matricula)).toEqual(["2"]);
    expect(filtrarFeriasAVencer(linhas, { ...filtrosFeriasVencerVazios, faixas: ["VENCIDO"] }).map((l) => l.matricula)).toEqual(["1"]);
    expect(filtrarFeriasAVencer(linhas, { ...filtrosFeriasVencerVazios, faixas: ["VENCIDO", "ACIMA_90"] }).map((l) => l.matricula)).toEqual(["1", "4"]);
    expect(filtrarFeriasAVencer(linhas, { ...filtrosFeriasVencerVazios, busca: "SERVIDOR 3" }).map((l) => l.matricula)).toEqual(["3"]);
  });

  it("agrupa por órgão com o maior saldo primeiro", () => {
    expect(distribuicaoPorOrgao(linhas).map((o) => [o.orgao, o.total, o.dias])).toEqual([["SEPLAG/MT", 3, 80], ["SEDUC/MT", 1, 30]]);
  });
});

describe("tela", () => {
  it("está no menu de Direitos e Benefícios", () => {
    const filhos = menuGestaoPessoas.find((m) => m.label === "Direitos e Benefícios")!.items!;
    expect(filhos.some((m) => m.label === "Dashboard de Férias a Vencer" && m.to === "/prototipos/sigep/dashboard-ferias-vencer")).toBe(true);
  });

  it("segue o padrão dos dashboards do Ingresso e recorta pelas abas de prazo", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 1, 12) });
    render(<MemoryRouter><DashboardFeriasVencerPage /></MemoryRouter>);
    expect(document.querySelector(".di-page .di-page-frame")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Dashboard de Férias a Vencer" })).toBeTruthy();
    expect(screen.getByText(/Última atualização:/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Atualizar dados/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Exportar Excel/ })).toBeTruthy();
    for (const titulo of ["Visão geral", "Gráficos gerenciais", "Servidores com saldo", "Períodos vencidos", "Vencem em até 30 dias",
      "Vencem em 31 a 90 dias", "Dias sem agendamento", "Saldo por Prazo de Vencimento", "Saldo por Órgão/Entidade", "Saldo por Tipo de Vínculo"]) {
      expect(screen.getByRole("heading", { name: titulo })).toBeTruthy();
    }
    expect(screen.getByText(/com concessivo vencido/)).toBeTruthy();
    const tabela = screen.getByRole("table", { name: "Férias a vencer" });
    expect(within(tabela).getAllByRole("row").length).toBeGreaterThan(1);

    // Aba "Vencidos": só concessivos vencidos, com ação de agendamento de ofício.
    fireEvent.click(screen.getByRole("tab", { name: /^Vencidos/ }));
    expect(screen.getByRole("tab", { name: /^Vencidos/ }).getAttribute("aria-selected")).toBe("true");
    const linhas = within(tabela).getAllByRole("row").slice(1);
    expect(linhas.length).toBeGreaterThan(0);
    expect(linhas.every((l) => l.textContent!.includes("Vencido há") && l.textContent!.includes("Agendar de ofício"))).toBe(true);

    fireEvent.click(screen.getByRole("tab", { name: /^Todos/ }));
    expect(within(tabela).getAllByRole("row").slice(1).some((l) => /Faltam|Vence hoje/.test(l.textContent!))).toBe(true);
  });

  it("Resolver agora abre os vencidos e a seleção notifica as chefias", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 1, 12) });
    render(<MemoryRouter><DashboardFeriasVencerPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Resolver agora" }));
    expect(screen.getByRole("tab", { name: /^Vencidos/ }).getAttribute("aria-selected")).toBe("true");

    const notificar = screen.getByRole("button", { name: "Notificar chefias dos selecionados" }) as HTMLButtonElement;
    expect(notificar.disabled).toBe(true);
    const tabela = screen.getByRole("table", { name: "Férias a vencer" });
    fireEvent.click(within(tabela).getAllByRole("checkbox", { name: /^Selecionar / }).find((c) => !c.getAttribute("aria-label")!.includes("todos"))!);
    expect(screen.getByText("1 selecionado")).toBeTruthy();
    fireEvent.click(notificar);
    expect(screen.getByRole("status").textContent).toMatch(/Notificação enviada a 1 chefia sobre 1 período/);
    expect(screen.getByText("0 selecionados")).toBeTruthy();
  });

  it("filtra pelo órgão ao clicar na barra e limpa os filtros", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 1, 12) });
    render(<MemoryRouter><DashboardFeriasVencerPage /></MemoryRouter>);
    const painel = screen.getByRole("region", { name: "Saldo por Órgão/Entidade" });
    const barras = within(painel).getAllByRole("button", { name: /^Filtrar / });
    const orgao = barras[0].querySelector(".di-bar-label")!.textContent!;
    fireEvent.click(barras[0]);
    const combo = screen.getByRole("combobox", { name: /Órgão\/Entidade/ }) as HTMLSelectElement;
    expect(combo.value).toBe(orgao);
    const tabela = screen.getByRole("table", { name: "Férias a vencer" });
    expect(within(tabela).getAllByRole("row").slice(1).every((l) => l.textContent!.includes(orgao))).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(combo.value).toBe("");
  });
});
