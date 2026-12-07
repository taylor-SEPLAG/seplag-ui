// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { criar, pertenceAoUsuario, vazio, type Chamado } from "./model";
import {
  carregarConsultas,
  dadosOperacionais,
  registrarConsulta,
} from "./homeModel";
import { atendeFiltrosGerenciais, filtrosDoPainel } from "./dashboardModel";

const usuario = { nome: "ROBERTO JUNIOR" };
const agora = Date.parse("2026-12-07T15:00:00Z");
const base = (): Chamado =>
  criar(
    {
      ...vazio(),
      assunto: "Ajuste",
      solicitante: "Ana",
      orgao: "SEPLAG",
      numeroFolha: "1",
      nomeFolha: "Normal",
      competencia: "12/2026",
      escopo: "Toda a folha",
      descricao: "Conferir valores.",
    },
    [],
    "Setorial",
    "2026-12-01T12:00:00Z",
  );
beforeEach(() => sessionStorage.clear());

it("calcula pendências e alertas somente para a área atual, excluindo encerradas", () => {
  const chamado = base();
  const aguardando: Chamado = {
    ...chamado,
    id: "aguardando",
    situacao: "Aguardando Setorial",
    responsavel: "Setorial",
    prioridade: "Alta",
  };
  const fechada: Chamado = {
    ...aguardando,
    id: "fechada",
    situacao: "Cancelado",
  };
  const outro: Chamado = {
    ...chamado,
    id: "outro",
    prioridade: "Alta",
    responsavel: "Folha de Pagamento",
  };
  const home = dadosOperacionais(
    [aguardando, fechada, outro],
    "Setorial",
    usuario,
    [],
    agora,
  );
  expect(home.pendentes.map((item) => item.id)).toEqual(["aguardando"]);
  expect(home.altas).toBe(1);
  expect(home.semMovimentacao).toBe(1);
  expect(home.aguardandoResposta).toBe(1);
  expect(home.criticas).toBe(1);
  expect(
    dadosOperacionais([aguardando], "Conformidade", usuario, [], agora)
      .pendentes,
  ).toEqual([]);
});

it("limita pendências a cinco e prioriza os registros de alta prioridade", () => {
  const chamado = base();
  const registros = Array.from({ length: 7 }, (_, i): Chamado => ({
    ...chamado,
    id: String(i),
    prioridade: i === 6 ? "Alta" : "Baixa",
  }));
  const home = dadosOperacionais(registros, "Conformidade", usuario, [], agora);
  expect(home.pendentes).toHaveLength(7);
  expect(home.minhasPendencias).toHaveLength(5);
  expect(home.minhasPendencias[0].id).toBe("6");
});

it("recupera apenas consultas e movimentações do usuário e preserva isolamento da sessão", () => {
  const primeiro = base();
  const segundo = { ...base(), id: "segundo" };
  const consultados = registrarConsulta(
    [],
    primeiro.id,
    usuario.nome,
    "2026-12-07T12:00:00Z",
  );
  expect(carregarConsultas(usuario.nome)).toEqual(consultados);
  expect(carregarConsultas("Outro usuário")).toEqual([]);
  expect(
    dadosOperacionais(
      [primeiro, segundo],
      "Setorial",
      usuario,
      consultados,
      agora,
    ).recentes.map((item) => item.id),
  ).toEqual([primeiro.id]);
  const atualizado = registrarConsulta(
    consultados,
    primeiro.id,
    usuario.nome,
    "2026-12-07T13:00:00Z",
  );
  expect(atualizado).toHaveLength(1);
  expect(
    dadosOperacionais([], "Setorial", usuario, atualizado, agora).recentes,
  ).toEqual([]);
});

it("Minhas solicitações usa o nome logado e considera o órgão somente quando cadastrado no perfil", () => {
  const chamado = { ...base(), solicitante: " roberto junior " };
  expect(pertenceAoUsuario(chamado, usuario)).toBe(true);
  expect(pertenceAoUsuario({ ...chamado, solicitante: "Ana" }, usuario)).toBe(
    false,
  );
  expect(
    pertenceAoUsuario(
      { ...chamado, solicitante: "Ana" },
      { ...usuario, orgao: "seplag" },
    ),
  ).toBe(true);
  expect(
    atendeFiltrosGerenciais(
      chamado,
      filtrosDoPainel(new URLSearchParams({ minhas: "1" })),
    ),
  ).toBe(true);
});
