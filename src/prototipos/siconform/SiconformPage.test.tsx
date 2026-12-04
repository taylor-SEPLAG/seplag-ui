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
import { MemoryRouter } from "react-router-dom";
import { SiconformPage } from "./SiconformPage";
import { carregar, STORAGE, SITUACOES } from "./model";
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
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const abrir = () =>
  render(
    <MemoryRouter>
      <SiconformPage />
    </MemoryRouter>,
  );
const preencher = (nome: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(nome), { target: { value: valor } });
it("exibe o último texto de parecer da Conformidade e da Folha na conclusão", () => {
  const chamado = carregar().chamados.find(
    (item) => item.situacao === "Concluido",
  )!;
  chamado.historico.push(
    ...(["Conformidade", "Folha de Pagamento"] as const).flatMap((area) => [
      {
        id: `anterior-${area}`,
        area,
        autor: "Analista",
        data: "2026-12-04T14:00:00Z",
        acao: "Mensagem registrada",
        mensagem: `Parecer anterior ${area}`,
        anexos: [],
      },
      {
        id: `atual-${area}`,
        area,
        autor: "Analista",
        data: "2026-12-04T15:00:00Z",
        acao: "Mensagem registrada",
        mensagem: `Texto preenchido no campo ${area}`,
        anexos: [],
      },
    ]),
  );
  localStorage.setItem(STORAGE, JSON.stringify([chamado]));
  abrir();
  fireEvent.click(
    screen.getByRole("button", { name: `Abrir ${chamado.protocolo}` }),
  );
  for (const area of ["Conformidade", "Folha de Pagamento"]) {
    const secao = screen.getByRole("region", { name: `Parecer da ${area}` });
    expect(
      within(secao).getByText(`Texto preenchido no campo ${area}`),
    ).toBeTruthy();
    expect(within(secao).queryByText(`Parecer anterior ${area}`)).toBeNull();
  }
});
it.each(SITUACOES)(
  "exibe pareceres da área correspondente em %s",
  (situacao) => {
    const chamado = carregar().chamados.find(
      (item) => item.situacao === situacao,
    )!;
    chamado.historico.push(
      ...(["Setorial", "Conformidade"] as const).map((area) => ({
        id: `parecer-${area}`,
        area,
        autor: "Responsável",
        data: "2026-12-04T15:00:00Z",
        acao: "Mensagem registrada",
        mensagem: `Parecer de teste ${area}`,
        anexos: [],
      })),
    );
    localStorage.setItem(STORAGE, JSON.stringify([chamado]));
    abrir();
    fireEvent.click(
      screen.getByRole("button", { name: `Abrir ${chamado.protocolo}` }),
    );
    const area =
      situacao === "Aguardando Setorial"
        ? "Setorial"
        : ["Encaminhado a Folha", "Em Atendimento", "Concluido"].includes(
              situacao,
            )
          ? "Conformidade"
          : undefined;
    if (area) {
      const secao = screen.getByRole("region", { name: `Parecer da ${area}` });
      expect(within(secao).getByText(`Parecer de teste ${area}`)).toBeTruthy();
      expect(
        within(secao).queryByText(
          `Parecer de teste ${area === "Setorial" ? "Conformidade" : "Setorial"}`,
        ),
      ).toBeNull();
    } else {
      expect(screen.queryByRole("region", { name: /Parecer da/ })).toBeNull();
    }
  },
);
it.each(SITUACOES)(
  "controla a seção de movimentação da Setorial em %s",
  (situacao) => {
    const chamado = carregar().chamados.find(
      (item) => item.situacao === situacao,
    )!;
    localStorage.setItem(STORAGE, JSON.stringify([chamado]));
    abrir();
    fireEvent.click(
      screen.getByRole("button", { name: `Abrir ${chamado.protocolo}` }),
    );
    const secao = screen.queryByText("Responder ou movimentar solicitação");
    if (["Aberto", "Aguardando Setorial"].includes(situacao)) {
      expect(secao).toBeTruthy();
    } else {
      expect(secao).toBeNull();
      expect(screen.queryByLabelText("Mensagem / Parecer")).toBeNull();
    }
    expect(screen.getByText("Dados da solicitação")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Histórico" })).toBeNull();
  },
);
it("abre a linha do tempo do registro e retorna à listagem sem alterar os dados", () => {
  const iniciais = carregar().chamados;
  localStorage.setItem(STORAGE, JSON.stringify(iniciais));
  abrir();
  const antes = carregar().chamados;
  const botao = screen.getAllByRole("button", { name: /^Histórico SC-/ })[0];
  const protocolo = botao.getAttribute("aria-label")!.replace("Histórico ", "");
  const chamado = antes.find((item) => item.protocolo === protocolo)!;
  fireEvent.click(botao);
  const modal = screen.getByRole("dialog");
  expect(within(modal).getByText(chamado.assunto)).toBeTruthy();
  expect(modal.querySelectorAll("ol.sc-historico > li")).toHaveLength(
    chamado.historico.length,
  );
  expect(
    within(modal).getAllByText(
      chamado.historico[0].autor + " · " + chamado.historico[0].area,
    ).length,
  ).toBeGreaterThan(0);
  fireEvent.click(within(modal).getByRole("button", { name: "Fechar" }));
  expect(carregar().chamados).toEqual(antes);
  expect(screen.getByRole("button", { name: "Nova solicitação" })).toBeTruthy();
});
it("permite abrir e enviar uma solicitação pela Conformidade", async () => {
  localStorage.setItem(STORAGE, "[]");
  sessionStorage.setItem("sigep.siconform.area", "Conformidade");
  abrir();
  fireEvent.click(screen.getByRole("button", { name: "Nova solicitação" }));
  preencher(/Assunto/, "Solicitação da Conformidade");
  preencher(/Órgão\/Entidade/, "SEPLAG");
  preencher(/Número da folha/, "1");
  preencher(/Nome da folha/, "Folha normal");
  preencher(/Competência/, "12/2026");
  preencher(/Abrangência/, "Toda a folha");
  preencher(/Descrição da solicitação/, "Analisar os valores da folha.");
  const enviar = screen.getByRole("button", { name: "Enviar à Conformidade" });
  expect((enviar as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(enviar);
  await waitFor(() =>
    expect(screen.getByText("Dados da solicitação")).toBeTruthy(),
  );
  const chamado = carregar().chamados[0];
  expect(chamado.historico[0].area).toBe("Conformidade");
  expect(chamado.responsavel).toBe("Conformidade");
  expect(chamado.situacao).toBe("Aberto");
});
it("abre solicitação com folha e grupo manuais, tramita até a folha e persiste o histórico", async () => {
  localStorage.setItem(STORAGE, "[]");
  abrir();
  fireEvent.click(screen.getByRole("button", { name: "Nova solicitação" }));
  preencher(/Assunto/, "Revisar auxílio transporte");
  expect((screen.getByLabelText(/Solicitante/) as HTMLInputElement).value).toBe(
    "ROBERTO JUNIOR",
  );
  expect(
    (screen.getByLabelText(/Solicitante/) as HTMLInputElement).readOnly,
  ).toBe(true);
  preencher(/Órgão\/Entidade/, "Órgão informado");
  preencher(/Número da folha/, "99");
  preencher(/Nome da folha/, "Folha manual de teste");
  preencher(/Competência/, "12/2026");
  preencher(/Abrangência/, "Grupo de eleitos");
  preencher(/Grupo de eleitos/, "Meu grupo manual");
  preencher(/Descrição da solicitação/, "Conferir os valores informados.");
  fireEvent.click(
    screen.getByRole("button", { name: "Enviar à Conformidade" }),
  );
  await waitFor(() =>
    expect(screen.getByText("Dados da solicitação")).toBeTruthy(),
  );
  expect(screen.getByText("Meu grupo manual")).toBeTruthy();
  expect(carregar().chamados[0].solicitante).toBe("ROBERTO JUNIOR");
  expect(carregar().chamados[0].nomeFolha).toBe("Folha manual de teste");
  preencher("Área de atuação", "Conformidade");
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .value,
  ).toBe("ROBERTO JUNIOR");
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .disabled,
  ).toBe(true);
  preencher("Ação", "analisar");
  preencher(/Mensagem \/ Parecer/, "Recebido para análise");
  fireEvent.click(screen.getByRole("button", { name: "Iniciar análise" }));
  preencher("Ação", "encaminhar");
  preencher(/Mensagem \/ Parecer/, "Encaminho para correção");
  fireEvent.click(screen.getByRole("button", { name: "Encaminhar à Folha" }));
  expect(carregar().chamados[0].responsavel).toBe("Folha de Pagamento");
  preencher("Área de atuação", "Folha de Pagamento");
  expect(
    screen.getByRole("option", { name: "Iniciar atendimento" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("option", { name: "Concluir solicitação" }),
  ).toBeNull();
  expect(carregar().chamados[0].historico).toHaveLength(3);
  cleanup();
  abrir();
  fireEvent.click(screen.getByRole("button", { name: /Abrir SC-/ }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(
    screen.getByRole("button", {
      name: "Histórico " + carregar().chamados[0].protocolo,
    }),
  );
  expect(
    within(screen.getByRole("dialog")).getByText("Encaminho para correção"),
  ).toBeTruthy();
});
it("cancela a abertura sem criar registros", () => {
  localStorage.setItem(STORAGE, "[]");
  abrir();
  fireEvent.click(screen.getByRole("button", { name: "Nova solicitação" }));
  preencher(/Assunto/, "Rascunho não enviado");
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  const modal = screen.getByRole("dialog");
  fireEvent.click(
    within(modal).getByRole("button", { name: "Descartar e voltar" }),
  );
  expect(carregar().chamados).toEqual([]);
  expect(screen.getByRole("button", { name: "Nova solicitação" })).toBeTruthy();
});
it("preserva o formulário e informa erro quando o armazenamento está cheio", () => {
  abrir();
  const aberta = carregar().chamados.find((c) => c.situacao === "Aberto")!;
  fireEvent.click(
    screen.getByRole("button", { name: "Abrir " + aberta.protocolo }),
  );
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .value,
  ).toBe("ROBERTO JUNIOR");
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .disabled,
  ).toBe(true);
  preencher(/Mensagem \/ Parecer/, "Complemento a preservar");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("QuotaExceededError");
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar mensagem" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "Não foi possível salvar",
  );
  expect(screen.getByDisplayValue("Complemento a preservar")).toBeTruthy();
});
