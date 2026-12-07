import { expect, it } from "vitest";
import {
  dadosGerenciais,
  semMovimentacao,
  atendeFiltrosGerenciais,
  filtrosDoPainel,
  dataMovimentacao,
} from "./dashboardModel";
import { criar, vazio } from "./model";

const dados = {
  ...vazio(),
  assunto: "Conferência",
  solicitante: "Ana",
  orgao: "SEPLAG",
  numeroFolha: "1",
  nomeFolha: "Normal",
  competencia: "12/2026",
  escopo: "Toda a folha" as const,
  descricao: "Verificar lançamentos.",
};

it("contabiliza a origem da abertura, independentemente da situação e da área responsável", () => {
  const setorial = criar(dados, [], "Setorial");
  const conformidade = criar(
    { ...dados, orgao: "SEFAZ" },
    [setorial],
    "Conformidade",
  );
  const resultado = dadosGerenciais([
    { ...setorial, situacao: "Concluido", responsavel: "Conformidade" },
    {
      ...setorial,
      id: "outro",
      orgao: " seplag ",
      competencia: "01/2027",
      escopo: "CPF",
      responsavel: "Folha de Pagamento",
    },
    {
      ...setorial,
      id: "terceiro",
      orgao: "SEFAZ",
      escopo: "Grupo de eleitos",
      situacao: "Cancelado",
    },
    conformidade,
  ]);
  expect(resultado.setorial).toBe(3);
  expect(resultado.conformidade).toBe(1);
  expect(resultado.orgaos).toEqual([
    { nome: "SEPLAG", quantidade: 2 },
    { nome: "SEFAZ", quantidade: 1 },
  ]);
  expect(resultado.competencias).toEqual([
    { nome: "01/2027", quantidade: 1 },
    { nome: "12/2026", quantidade: 3 },
  ]);
  expect(
    resultado.abrangencias.reduce((soma, item) => soma + item.quantidade, 0),
  ).toBe(4);
  expect(
    resultado.abrangencias.find((item) => item.nome === "Toda Folha")
      ?.quantidade,
  ).toBe(2);
});

it("trata dados ausentes e um painel sem solicitações", () => {
  expect(dadosGerenciais([])).toEqual({
    setorial: 0,
    conformidade: 0,
    outrasOrigens: 0,
    orgaos: [],
    competencias: [],
    abrangencias: [],
  });
  const semOrigem = { ...criar(dados, [], "Setorial"), historico: [] };
  expect(dadosGerenciais([semOrigem]).outrasOrigens).toBe(1);
  expect(dadosGerenciais([semOrigem]).setorial).toBe(0);
});

it("considera somente registros ativos há mais de cinco dias sem movimentação", () => {
  const agora = Date.parse("2026-12-07T15:00:00Z");
  const chamado = criar(dados, [], "Setorial");
  expect(
    semMovimentacao(
      { ...chamado, atualizadoEm: "2026-12-02T15:00:00Z" },
      agora,
    ),
  ).toBe(false);
  expect(
    semMovimentacao(
      { ...chamado, atualizadoEm: "2026-12-02T14:59:59Z" },
      agora,
    ),
  ).toBe(true);
  expect(
    semMovimentacao(
      {
        ...chamado,
        atualizadoEm: "2026-11-01T15:00:00Z",
        situacao: "Concluido",
      },
      agora,
    ),
  ).toBe(false);
  expect(
    semMovimentacao(
      {
        ...chamado,
        atualizadoEm: "2026-11-01T15:00:00Z",
        situacao: "Cancelado",
      },
      agora,
    ),
  ).toBe(false);
  expect(semMovimentacao({ ...chamado, atualizadoEm: "inválida" }, agora)).toBe(
    false,
  );
});

it("combina filtros dos atalhos sem confundir origem com responsabilidade", () => {
  const chamado = {
    ...criar(dados, [], "Setorial"),
    prioridade: "Alta" as const,
    situacao: "Em Atendimento" as const,
    responsavel: "Folha de Pagamento" as const,
  };
  const filtros = filtrosDoPainel(
    new URLSearchParams({
      origem: "Setorial",
      orgao: " seplag ",
      competencia: "12/2026",
      abrangencia: "Toda a folha",
      prioridade: "Alta",
    }),
  );
  expect(atendeFiltrosGerenciais(chamado, filtros)).toBe(true);
  expect(
    atendeFiltrosGerenciais(chamado, { ...filtros, origem: "Conformidade" }),
  ).toBe(false);
  expect(
    atendeFiltrosGerenciais(chamado, { ...filtros, prioridade: "Baixa" }),
  ).toBe(false);
  expect(
    atendeFiltrosGerenciais(chamado, { ...filtros, abrangencia: "CPF" }),
  ).toBe(false);
  expect(
    atendeFiltrosGerenciais(chamado, { ...filtros, competencia: "01/2027" }),
  ).toBe(false);
});

it("formata movimentações no fuso de Cuiabá, inclusive na virada do dia", () => {
  const agora = new Date("2026-12-07T05:00:00Z");
  expect(dataMovimentacao("2026-12-07T04:30:00Z", agora)).toBe(
    "Hoje, às 00:30",
  );
  expect(dataMovimentacao("2026-12-07T03:30:00Z", agora)).toBe(
    "Ontem, às 23:30",
  );
  expect(dataMovimentacao("2026-12-01T16:00:00Z", agora)).toBe(
    "01/12/2026, às 12:00",
  );
});

it("combina o usuário e a área no destaque Minhas solicitações sem incluir outras áreas", () => {
  const minha = criar(
    { ...dados, solicitante: "ROBERTO JUNIOR" },
    [],
    "Setorial",
  );
  const daArea = {
    ...minha,
    solicitante: "Ana",
    responsavel: "Setorial" as const,
  };
  const outra = { ...daArea, responsavel: "Folha de Pagamento" as const };
  const filtros = filtrosDoPainel(
    new URLSearchParams({ minhas: "1", incluirArea: "Setorial" }),
  );
  expect(atendeFiltrosGerenciais(minha, filtros)).toBe(true);
  expect(atendeFiltrosGerenciais(daArea, filtros)).toBe(true);
  expect(atendeFiltrosGerenciais(outra, filtros)).toBe(false);
});
