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
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-07T18:00:00Z"));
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
it("aplica período personalizado a todos os blocos e preserva datas na listagem", () => {
  const base = criar(
    {
      ...vazio(),
      assunto: "Ajuste de valores",
      descricao: "Conferir valores",
      solicitante: "Ana",
      orgao: "SEPLAG",
      numeroFolha: "1",
      nomeFolha: "Normal",
      competencia: "12/2026",
      escopo: "Toda a folha",
    },
    [],
    "Setorial",
  );
  localStorage.setItem(
    STORAGE,
    JSON.stringify([
      {
        ...base,
        id: "dentro",
        protocolo: "SC-2026-0800",
        criadoEm: "2026-12-03T12:00:00Z",
        atualizadoEm: "2026-12-03T12:00:00Z",
      },
      {
        ...base,
        id: "fora",
        protocolo: "SC-2026-0801",
        criadoEm: "2026-11-01T12:00:00Z",
        atualizadoEm: "2026-11-01T12:00:00Z",
      },
    ]),
  );
  abrir();
  fireEvent.change(screen.getByLabelText("Período analisado"), {
    target: { value: "personalizado" },
  });
  fireEvent.change(screen.getByLabelText("Data inicial"), {
    target: { value: "2026-12-01" },
  });
  fireEvent.change(screen.getByLabelText("Data final"), {
    target: { value: "2026-12-04" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
  const card = screen.getByText("Total de solicitações").closest("a")!;
  expect(within(card).getByText("1")).toBeTruthy();
  expect(card.getAttribute("href")).toContain(
    "inicio=2026-12-01&fim=2026-12-04",
  );
  expect(
    within(
      screen.getByRole("region", { name: "Últimas movimentações" }),
    ).queryByText("SC-2026-0801"),
  ).toBeNull();
  expect(
    within(
      screen.getByRole("region", { name: "Situação atual das solicitações" }),
    ).getByRole("link", { name: "Aberto 1" }),
  ).toBeTruthy();
  fireEvent.click(card);
  expect(screen.getAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(1);
  expect(screen.getByText(/Recorte do painel:/).textContent).toContain(
    "01/12/2026 até 04/12/2026",
  );
});
it("aplica períodos rápidos imediatamente e preserva o filtro ao navegar", () => {
  abrir();
  const filtro = screen.getByLabelText(
    "Período analisado",
  ) as HTMLSelectElement;
  expect(filtro.value).toBe("30");
  expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull();
  fireEvent.change(filtro, { target: { value: "7" } });
  expect(
    screen.getByRole("link", { name: "Ver solicitações" }).getAttribute("href"),
  ).toContain("inicio=2026-12-01&fim=2026-12-07");
  fireEvent.click(screen.getByRole("link", { name: "Ver solicitações" }));
  fireEvent.click(screen.getByRole("link", { name: "Painel gerencial" }));
  expect(
    (screen.getByLabelText("Período analisado") as HTMLSelectElement).value,
  ).toBe("7");
  expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull();
});
it("mantém o recorte aplicado enquanto a competência é editada", () => {
  abrir();
  const href = screen
    .getByRole("link", { name: "Ver solicitações" })
    .getAttribute("href");
  fireEvent.change(screen.getByLabelText("Período analisado"), {
    target: { value: "competencia" },
  });
  const competencia = screen.getByLabelText("Competência") as HTMLSelectElement;
  fireEvent.change(competencia, { target: { value: "12/2026" } });
  expect(
    screen.getByRole("link", { name: "Ver solicitações" }).getAttribute("href"),
  ).toBe(href);
  fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
  expect(
    screen.getByRole("link", { name: "Ver solicitações" }).getAttribute("href"),
  ).toContain("competencia=12%2F2026");
  expect(
    screen.getByText("Período analisado: Competência 12/2026"),
  ).toBeTruthy();
});
it("impede aplicar datas incompletas ou invertidas sem alterar os dados", () => {
  abrir();
  const href = screen
    .getByRole("link", { name: "Ver solicitações" })
    .getAttribute("href");
  fireEvent.change(screen.getByLabelText("Período analisado"), {
    target: { value: "personalizado" },
  });
  fireEvent.change(screen.getByLabelText("Data inicial"), {
    target: { value: "" },
  });
  expect(
    screen.getByRole("button", { name: "Aplicar" }).hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.change(screen.getByLabelText("Data inicial"), {
    target: { value: "2026-12-07" },
  });
  fireEvent.change(screen.getByLabelText("Data final"), {
    target: { value: "2026-12-01" },
  });
  expect(
    screen.getByRole("button", { name: "Aplicar" }).hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen.getByRole("link", { name: "Ver solicitações" }).getAttribute("href"),
  ).toBe(href);
});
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
    screen.getByRole("heading", { name: "Situação atual das solicitações" }),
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
  const setorial = {
    ...criar(dados, [], "Setorial"),
    criadoEm: "2026-12-01T12:00:00Z",
  };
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
  localStorage.setItem(
    STORAGE,
    JSON.stringify([
      setorial,
      { ...conformidade, criadoEm: "2026-12-02T12:00:00Z" },
    ]),
  );
  abrir();
  fireEvent.click(screen.getByRole("tab", { name: "Por órgão" }));
  const orgaos = screen.getByRole("table", { name: "Distribuição por órgão" });
  expect(within(orgaos).getByRole("link", { name: "SEPLAG 1" })).toBeTruthy();
  expect(within(orgaos).getByRole("link", { name: "SEFAZ 1" })).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Por competência" }));
  const competencias = screen.getByRole("table", {
    name: "Distribuição por competência",
  });
  expect(within(competencias).getAllByRole("row")[1].textContent).toContain(
    "01/2027",
  );
  fireEvent.click(screen.getByRole("tab", { name: "Por abrangência" }));
  const abrangencias = screen.getByRole("table", {
    name: "Distribuição por abrangência",
  });
  expect(within(abrangencias).getByText("CPF")).toBeTruthy();
  expect(within(abrangencias).getByText("Toda a folha")).toBeTruthy();
});

it("apresenta o dashboard sem registros e sem percentuais inválidos", () => {
  localStorage.setItem(STORAGE, "[]");
  abrir();
  expect(
    screen.getByText("Nenhuma movimentação para exibir no período."),
  ).toBeTruthy();
  expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
});

it("inicia filtros avançados recolhidos e utiliza Situação para as etapas", () => {
  abrir();
  fireEvent.click(screen.getByRole("link", { name: "Ver solicitações" }));
  expect(screen.getByRole("button", { name: "Mais filtros" }).getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Mais filtros" }));
  const filtros = screen.getByRole("region", { name: "Filtros avançados" });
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
  fireEvent.click(screen.getByRole("button", { name: "Mais filtros" }));
  fireEvent.change(screen.getByLabelText("Prioridade"), {
    target: { value: "Alta" },
  });
  const quantidade = screen.getAllByRole("button", {
    name: /^Abrir SC-/,
  }).length;
  fireEvent.click(screen.getByRole("button", { name: "Recolher filtros" }));
  expect(
    screen
      .getByRole("button", { name: "Mais filtros" })
      .getAttribute("aria-expanded"),
  ).toBe("false");
  expect(screen.queryByRole("combobox", { name: "Prioridade" })).toBeNull();
  expect(screen.queryAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    quantidade,
  );
  fireEvent.click(screen.getByRole("button", { name: "Mais filtros" }));
  expect(
    (screen.getByRole("combobox", { name: "Prioridade" }) as HTMLSelectElement)
      .value,
  ).toBe("Alta");
});

it("abre prioridade alta já filtrada e permite limpar o filtro gerencial", () => {
  abrir();
  const card = screen.getByRole("link", {
    name: /solicitaç.*de prioridade alta/,
  });
  fireEvent.click(card);
  expect((screen.getByLabelText("Prioridade") as HTMLSelectElement).value).toBe(
    "Alta",
  );
  const esperados = carregar().chamados.filter(
    (item) => !encerrado(item) && item.prioridade === "Alta",
  );
  expect(screen.queryAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    esperados.length,
  );
  fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
  expect((screen.getByLabelText("Prioridade") as HTMLSelectElement).value).toBe(
    "",
  );
  expect(screen.queryAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    10,
  );
});

it.each(SITUACOES)("abre a etapa %s com seu filtro exato", (situacao) => {
  abrir();
  const fluxo = screen.getByRole("region", {
    name: "Situação atual das solicitações",
  });
  expect(within(fluxo).getAllByRole("link")).toHaveLength(8);
  const esperados = carregar().chamados.filter(
    (item) => item.situacao === situacao,
  );
  fireEvent.click(
    within(fluxo).getByRole("link", {
      name: `${({ "Em Analise": "Em Análise", "Encaminhado a Folha": "Encaminhado à Folha", Concluido: "Concluído" } as Record<string, string>)[situacao] ?? situacao} ${esperados.length}`,
    }),
  );
  expect((screen.getByLabelText("Situação") as HTMLSelectElement).value).toBe(
    situacao,
  );
  expect(screen.queryAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    esperados.length,
  );
});

it("abre competência e abrangência com filtros exatos", () => {
  abrir();
  fireEvent.click(screen.getByRole("tab", { name: "Por competência" }));
  const tabela = screen.getByRole("table", {
    name: "Distribuição por competência",
  });
  fireEvent.click(within(tabela).getByRole("link", { name: /^12\/2026 / }));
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
  const base = {
    ...criar(dados, [], "Setorial"),
    criadoEm: "2026-11-25T12:00:00Z",
  };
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
  expect(screen.queryAllByRole("button", { name: /^Abrir SC-/ })).toHaveLength(
    1,
  );
});
