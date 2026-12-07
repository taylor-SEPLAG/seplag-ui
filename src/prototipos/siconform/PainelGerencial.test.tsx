// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { SiconformPage } from "./SiconformPage";
import { carregar, criar, vazio, encerrado, STORAGE, SITUACOES } from "./model";
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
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
afterEach(cleanup);
function abrir() {
  return render(
    <MemoryRouter initialEntries={["/prototipos/siconform"]}>
      <Routes>
        <Route
          path="/prototipos/siconform"
          element={<SiconformPage key="painel" painel />}
        />
        <Route
          path="/prototipos/siconform/chamados"
          element={<SiconformPage key="solicitações" />}
        />
      </Routes>
    </MemoryRouter>,
  );
}
it("abre no painel e lista Solicitações da Conformidade abaixo no menu", () => {
  abrir();
  expect(
    screen.getByRole("heading", { name: "Painel Gerencial" }),
  ).toBeTruthy();
  const nav = screen.getByRole("navigation", {
    name: "Menu principal do SIGEP",
  });
  const links = within(nav)
    .getAllByRole("link")
    .map((a) => a.textContent);
  expect(links.indexOf("Painel gerencial")).toBeLessThan(
    links.indexOf("Gestão de Solicitações"),
  );
  expect(
    screen.getByRole("heading", { name: "Fluxo das solicitações" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Ver solicitações" }));
  expect(
    screen.getByRole("heading", { name: "Solicitações de Ajustes da Folha" }),
  ).toBeTruthy();
  expect(screen.getAllByRole("row")).toHaveLength(
    Math.min(10, carregar().chamados.length) + 1,
  );
});
it("abre a listagem filtrada ao selecionar uma situação no painel", () => {
  abrir();
  fireEvent.click(screen.getByRole("link", { name: "Aguardando Setorial 1" }));
  expect(
    screen.getByLabelText("Situação").getAttribute("value") ??
      (screen.getByLabelText("Situação") as HTMLSelectElement).value,
  ).toBe("Aguardando Setorial");
  expect(screen.getAllByRole("row")).toHaveLength(2);
  expect(screen.getAllByRole("button", { name: /Abrir SC-/ })).toHaveLength(1);
});
it("atualiza o indicador da área selecionada e filtra apenas suas pendências", () => {
  abrir();
  fireEvent.change(screen.getByLabelText("Área de atuação"), {
    target: { value: "Conformidade" },
  });
  const card = screen.getByText("Pendentes na minha área").closest("a")!;
  const pendentes = carregar().chamados.filter(
    (item) => item.responsavel === "Conformidade" && !encerrado(item),
  ).length;
  expect(within(card).getByText(String(pendentes))).toBeTruthy();
  fireEvent.click(card);
  expect(
    (screen.getByLabelText("Área responsável") as HTMLSelectElement).value,
  ).toBe("Conformidade");
  expect(screen.getAllByRole("row")).toHaveLength(Math.min(10, pendentes) + 1);
});

it("exibe os indicadores por origem, órgão, competência e abrangência", () => {
  const dados = {
    ...vazio(),
    assunto: "Conferir pagamento",
    solicitante: "Ana",
    orgao: "SEPLAG",
    numeroFolha: "1",
    nomeFolha: "Normal",
    competencia: "12/2026",
    escopo: "Toda a folha" as const,
    descricao: "Conferir os valores.",
  };
  const setorial = criar(dados, [], "Setorial");
  const conformidade = criar(
    {
      ...dados,
      orgao: "SEFAZ",
      competencia: "01/2027",
      escopo: "CPF",
      cpf: "12345678901",
      prioridade: "Alta",
    },
    [setorial],
    "Conformidade",
  );
  localStorage.setItem(STORAGE, JSON.stringify([setorial, conformidade]));
  abrir();
  const origem = screen.getByRole("region", {
    name: "Origem das solicitações",
  });
  expect(within(origem).getAllByText("1")).toHaveLength(2);
  const orgaos = screen.getByRole("table", {
    name: "Solicitações da Setorial por órgão",
  });
  expect(
    within(orgaos).getByRole("row", { name: /SEPLAG/ }).textContent,
  ).toContain("1");
  expect(within(orgaos).queryByText("SEFAZ")).toBeNull();
  const competencias = screen.getByRole("table", {
    name: "Solicitações por competência",
  });
  expect(within(competencias).getAllByRole("row")[1].textContent).toContain(
    "01/2027",
  );
  const abrangencias = screen.getByRole("table", {
    name: "Solicitações por abrangência",
  });
  expect(within(abrangencias).getByText("CPF")).toBeTruthy();
  expect(within(abrangencias).getByText("Toda Folha")).toBeTruthy();
});

it("apresenta o dashboard sem registros e sem percentuais inválidos", () => {
  localStorage.setItem(STORAGE, "[]");
  abrir();
  expect(screen.getAllByText("Nenhuma solicitação para exibir.")).toHaveLength(
    3,
  );
  expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
});

it("mantém filtros gerenciais visíveis e utiliza somente Situação para as etapas", () => {
  abrir();
  fireEvent.click(screen.getByRole("link", { name: "Ver solicitações" }));
  const filtros = screen.getByRole("region", { name: "Filtros gerenciais" });
  expect(filtros.tagName).toBe("SECTION");
  for (const campo of [
    "Prioridade",
    "Competência",
    "Abrangência",
    "Órgão",
    "Origem",
  ]) {
    expect(within(filtros).getByLabelText(campo)).toBeTruthy();
  }
  expect(screen.queryByLabelText("Etapa do fluxo")).toBeNull();
  expect(
    within(screen.getByLabelText("Situação")).getAllByRole("option"),
  ).toHaveLength(SITUACOES.length + 1);
});

it("recolhe e expande filtros gerenciais preservando os valores e os resultados", () => {
  abrir();
  fireEvent.click(screen.getByRole("link", { name: "Ver solicitações" }));
  fireEvent.change(screen.getByLabelText("Prioridade"), {
    target: { value: "Alta" },
  });
  const quantidade = screen.getAllByRole("button", {
    name: /^Abrir SC-/,
  }).length;
  fireEvent.click(screen.getByRole("button", { name: "Recolher filtros" }));
  expect(
    screen
      .getByRole("button", { name: "Expandir filtros" })
      .getAttribute("aria-expanded"),
  ).toBe("false");
  expect(screen.queryByRole("combobox", { name: "Prioridade" })).toBeNull();
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    quantidade,
  );
  fireEvent.click(screen.getByRole("button", { name: "Expandir filtros" }));
  expect(
    (screen.getByRole("combobox", { name: "Prioridade" }) as HTMLSelectElement)
      .value,
  ).toBe("Alta");
});

it("abre prioridade alta já filtrada e permite limpar o filtro gerencial", () => {
  abrir();
  const card = screen.getByText("Prioridade alta").closest("a")!;
  fireEvent.click(card);
  expect((screen.getByLabelText("Prioridade") as HTMLSelectElement).value).toBe(
    "Alta",
  );
  const esperados = carregar().chamados.filter(
    (item) => !encerrado(item) && item.prioridade === "Alta",
  );
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    esperados.length,
  );
  fireEvent.click(screen.getByRole("button", { name: "Limpar filtro" }));
  expect((screen.getByLabelText("Prioridade") as HTMLSelectElement).value).toBe(
    "",
  );
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    10,
  );
});

it.each(SITUACOES)("abre a etapa %s com seu filtro exato", (situacao) => {
  abrir();
  const fluxo = screen.getByRole("region", { name: "Fluxo das solicitações" });
  expect(within(fluxo).getAllByRole("link")).toHaveLength(8);
  const esperados = carregar().chamados.filter(
    (item) => item.situacao === situacao,
  );
  fireEvent.click(
    within(fluxo).getByRole("link", {
      name: `${situacao} ${esperados.length}`,
    }),
  );
  expect((screen.getByLabelText("Situação") as HTMLSelectElement).value).toBe(
    situacao,
  );
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    esperados.length,
  );
});

it("abre competência e abrangência com filtros exatos", () => {
  abrir();
  const tabela = screen.getByRole("table", {
    name: "Solicitações por competência",
  });
  fireEvent.click(within(tabela).getByRole("link", { name: "12/2026" }));
  expect(
    (screen.getByLabelText("Competência") as HTMLSelectElement).value,
  ).toBe("12/2026");
  for (const row of screen.getAllByRole("row").slice(1))
    expect(row.textContent).toContain("12/2026");
});

it("o alerta de solicitações paradas exclui encerradas e abre o filtro correspondente", () => {
  const dados = {
    ...vazio(),
    assunto: "Solicitação parada",
    solicitante: "Ana",
    orgao: "SEPLAG",
    numeroFolha: "1",
    nomeFolha: "Normal",
    competencia: "12/2026",
    escopo: "Toda a folha" as const,
    descricao: "Conferir os valores.",
  };
  const base = criar(dados, [], "Setorial");
  const antiga = new Date(Date.now() - 6 * 86400000).toISOString();
  localStorage.setItem(
    STORAGE,
    JSON.stringify([
      { ...base, atualizadoEm: antiga },
      {
        ...base,
        id: "concluida",
        protocolo: "SC-2026-0900",
        atualizadoEm: antiga,
        situacao: "Concluido",
      },
      {
        ...base,
        id: "recente",
        protocolo: "SC-2026-0901",
        atualizadoEm: new Date().toISOString(),
      },
    ]),
  );
  abrir();
  fireEvent.click(
    screen.getByRole("link", {
      name: /1 solicitação há mais de 5 dias sem movimentação/,
    }),
  );
  expect(
    (
      screen.getByLabelText(
        "Há mais de 5 dias sem movimentação",
      ) as HTMLInputElement
    ).checked,
  ).toBe(true);
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(1);
});
