// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SiconformPage } from "./SiconformPage";
import { PaginaInicialSiconform } from "./PaginaInicialSiconform";
import { criar, vazio, STORAGE, type Chamado } from "./model";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(STORAGE + ".cenarios-v2", "1");
  localStorage.setItem(STORAGE + ".abertos-v2", "1");
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function registros(): Chamado[] {
  const dados = {
    ...vazio(),
    assunto: "Ajuste do usuário",
    solicitante: "ROBERTO JUNIOR",
    orgao: "SEPLAG",
    numeroFolha: "1",
    nomeFolha: "Normal",
    competencia: "12/2026",
    escopo: "Toda a folha" as const,
    descricao: "Conferir os valores.",
  };
  const propria = criar(dados, [], "Setorial");
  const pendente = criar(
    { ...dados, assunto: "Complemento da área", solicitante: "Ana" },
    [propria],
    "Setorial",
  );
  return [
    propria,
    {
      ...pendente,
      situacao: "Aguardando Setorial",
      responsavel: "Setorial",
      prioridade: "Alta",
    },
  ];
}
function abrir(dados = registros()) {
  localStorage.setItem(STORAGE, JSON.stringify(dados));
  return render(
    <MemoryRouter initialEntries={["/prototipos/siconform/inicio"]}>
      <Routes>
        <Route
          path="/prototipos/siconform/inicio"
          element={<SiconformPage key="inicio" inicio />}
        />
        <Route
          path="/prototipos/siconform"
          element={<SiconformPage key="painel" painel />}
        />
        <Route
          path="/prototipos/siconform/chamados"
          element={<SiconformPage key="lista" />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

it("apresenta uma home operacional com saudação, três acessos rápidos e nenhuma distribuição analítica", () => {
  abrir();
  expect(
    screen.getByRole("heading", { name: "Olá, Servidor(a)!" }),
  ).toBeTruthy();
  const atalhos = screen.getByRole("navigation", {
    name: "Acesso rápido",
  });
  expect(within(atalhos).getAllByRole("link")).toHaveLength(2);
  expect(
    within(atalhos).getByRole("button", { name: /^Nova solicitação/ }),
  ).toBeTruthy();
  expect(
    screen.getByRole("region", { name: "Minhas pendências" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("heading", { name: "Solicitações por competência" }),
  ).toBeNull();
  expect(
    screen.queryByRole("heading", { name: "Origem das solicitações" }),
  ).toBeNull();
});

it("abre Nova solicitação e preserva o painel como uma tela separada", () => {
  abrir();
  fireEvent.click(screen.getByRole("button", { name: /^Nova solicitação/ }));
  expect(
    screen.getByRole("heading", { name: "Nova solicitação" }),
  ).toBeTruthy();
  expect(screen.getByLabelText(/Assunto/)).toBeTruthy();
});

it("apresenta a introdução antes dos atalhos e abre os detalhes do fluxo", async () => {
  abrir();
  const introducao = screen.getByRole("region", {
    name: "Como funciona o SICONFORME?",
  });
  expect(within(introducao).getAllByRole("listitem")).toHaveLength(4);
  const atalhos = screen.getByRole("region", { name: "Acesso rápido" });
  expect(
    introducao.compareDocumentPosition(atalhos) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  fireEvent.click(
    within(introducao).getByRole("button", {
      name: "Entenda o fluxo completo",
    }),
  );
  const modal = screen.getByRole("dialog");
  expect(
    within(modal).getByText("Entenda o fluxo completo do SICONFORME"),
  ).toBeTruthy();
  expect(
    within(modal).getByText(/a Conformidade escolhe o destino/),
  ).toBeTruthy();
  expect(
    within(modal).getByRole("img", {
      name: /Fluxo das situações da solicitação/,
    }),
  ).toBeTruthy();
  expect(within(modal).getAllByRole("table")).toHaveLength(3);
  const abaConformidade = within(modal).getByRole("tab", {
    name: "Abertura pela Conformidade",
  });
  fireEvent.click(abaConformidade);
  expect(abaConformidade.getAttribute("aria-selected")).toBe("true");
  const fluxoConformidade = within(modal).getByRole("img", {
    name: /^Fluxo das situações da solicitação — abertura pela Conformidade/,
  });
  expect(
    fluxoConformidade.querySelectorAll('[data-terminal="inicio"]'),
  ).toHaveLength(1);
  expect(
    fluxoConformidade.querySelectorAll('[data-terminal="fim"]'),
  ).toHaveLength(2);
  expect(
    within(fluxoConformidade).queryByText("Aberto", { exact: true }),
  ).toBeNull();
  expect(within(fluxoConformidade).getByText("À Setorial")).toBeTruthy();
  expect(
    within(fluxoConformidade).getByText("À Folha de Pagamento"),
  ).toBeTruthy();
  expect(
    fluxoConformidade.querySelector('path[data-acao="analisar"]'),
  ).toBeNull();
  expect(
    fluxoConformidade.querySelector(
      'path[data-acao="cancelar"][data-de="Aberto"]',
    ),
  ).toBeNull();
  expect(
    fluxoConformidade
      .querySelector('path[data-acao="responder"]')
      ?.getAttribute("data-para"),
  ).toBe("Em Analise");
  expect(
    fluxoConformidade
      .querySelector('path[data-acao="validar"]')
      ?.getAttribute("data-para"),
  ).toBe("Corrigido");
  expect(
    fluxoConformidade
      .querySelector('path[data-acao="devolver"]')
      ?.getAttribute("data-para"),
  ).toBe("Encaminhado a Folha");
  expect(
    fluxoConformidade.querySelectorAll('path[data-acao="concluir"]'),
  ).toHaveLength(2);
  fireEvent.keyDown(abaConformidade, { key: "ArrowLeft" });
  const fluxoSetorial = within(modal).getByRole("img", {
    name: /^Fluxo das situações da solicitação — abertura pela Setorial/,
  });
  expect(
    fluxoSetorial.querySelectorAll('[data-terminal="inicio"]'),
  ).toHaveLength(1);
  expect(fluxoSetorial.querySelectorAll('[data-terminal="fim"]')).toHaveLength(
    2,
  );
  expect(
    fluxoSetorial
      .querySelector('path[data-acao="analisar"]')
      ?.getAttribute("data-para"),
  ).toBe("Em Analise");
  expect(
    fluxoSetorial.querySelectorAll('path[data-acao="cancelar"]'),
  ).toHaveLength(2);
  expect(
    within(fluxoSetorial).getByText("Aberto", { exact: true }),
  ).toBeTruthy();
  expect(
    within(modal).getByRole("region", { name: "Regras comuns" }),
  ).toBeTruthy();
  fireEvent.click(within(modal).getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("o atalho Painel Gerencial abre a tela analítica já existente", () => {
  abrir();
  const atalhos = screen.getByRole("navigation", {
    name: "Acesso rápido",
  });
  fireEvent.click(
    within(atalhos).getByRole("link", { name: /^Painel Gerencial/ }),
  );
  expect(
    screen.getByRole("heading", { name: "Painel Gerencial" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("region", { name: "Fluxo das solicitações" }),
  ).toBeTruthy();
  expect(screen.queryByText("Para você agora")).toBeNull();
});

it("Minhas solicitações inclui registros do usuário logado e da área atual", () => {
  abrir();
  fireEvent.click(screen.getByRole("link", { name: /^Minhas solicitações/ }));
  expect(
    (screen.getByLabelText("Minhas solicitações") as HTMLInputElement).checked,
  ).toBe(true);
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(2);
  expect(screen.getByText("ROBERTO JUNIOR", { selector: "td" })).toBeTruthy();
});

it("abre as pendências filtradas pela área e atualiza o conteúdo ao trocar a atuação", () => {
  abrir();
  const tabela = screen.getByRole("table", { name: "Minhas pendências" });
  expect(within(tabela).getAllByRole("row")).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("Área de atuação"), {
    target: { value: "Folha de Pagamento" },
  });
  expect(
    screen.getByText("Você não possui solicitações pendentes no momento."),
  ).toBeTruthy();
  expect(
    (
      screen.getByRole("button", {
        name: /^Nova solicitação/,
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.change(screen.getByLabelText("Área de atuação"), {
    target: { value: "Setorial" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Ver todas" }));
  expect(
    (screen.getByLabelText("Área responsável") as HTMLSelectElement).value,
  ).toBe("Setorial");
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(1);
});

it("permite apenas consultar pelo olho e retorna à home simplificada", () => {
  const dados = registros().map((item) => ({
    ...item,
    historico: item.historico.map((h) => ({ ...h, autor: "Ana" })),
  }));
  abrir(dados);
  const pendencias = screen.getByRole("region", { name: "Minhas pendências" });
  fireEvent.click(
    within(pendencias).getByRole("button", { name: /^Visualizar SC-/ }),
  );
  expect(screen.queryByText("Responder ou movimentar solicitação")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(
    screen.getByRole("region", { name: "Minhas pendências" }),
  ).toBeTruthy();
  for (const name of [
    "Atividade recente",
    "Para você agora",
    "Como funciona o atendimento",
  ]) {
    expect(screen.queryByRole("region", { name })).toBeNull();
  }
});

it("abre avisos no modal padronizado e permite fechá-los", () => {
  abrir();
  const avisos = screen.getByRole("region", { name: "Avisos do SICONFORM" });
  expect(within(avisos).getAllByRole("button")).toHaveLength(3);
  fireEvent.click(
    within(avisos).getByRole("button", { name: /Acompanhe o histórico/ }),
  );
  const modal = screen.getByRole("dialog");
  expect(within(modal).getByText(/O botão Histórico reúne/)).toBeTruthy();
  fireEvent.click(within(modal).getByRole("button", { name: "Fechar" }));
});

it("exibe os estados vazios sem grandes grids e sem alertas fictícios", () => {
  render(
    <MemoryRouter>
      <PaginaInicialSiconform
        chamados={[]}
        area="Setorial"
        consultas={[]}
        abrir={vi.fn()}
        novo={vi.fn()}
        podeGravar
        avisos={[]}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByText("Nenhuma pendência crítica na sua área."),
  ).toBeTruthy();
  expect(
    screen.getByText("Você não possui solicitações pendentes no momento."),
  ).toBeTruthy();
  expect(
    screen.queryByRole("region", { name: "Atividade recente" }),
  ).toBeNull();
  expect(screen.getByText("Nenhum aviso disponível no momento.")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByRole("heading", { name: "Tudo em dia" })).toBeTruthy();
  expect(screen.queryByText("Pendências importantes")).toBeNull();
});

it("mantém o estado positivo quando há pendência regular sem criticidade", () => {
  const regular = {
    ...registros()[0],
    prioridade: "Baixa" as const,
    atualizadoEm: new Date().toISOString(),
  };
  render(
    <MemoryRouter>
      <PaginaInicialSiconform
        chamados={[regular]}
        area="Conformidade"
        consultas={[]}
        abrir={vi.fn()}
        novo={vi.fn()}
        podeGravar
        avisos={[]}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("1 solicitação requer sua atenção")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Tudo em dia" })).toBeTruthy();
  expect(
    screen.getByText("Nenhuma pendência crítica na sua área."),
  ).toBeTruthy();
});
