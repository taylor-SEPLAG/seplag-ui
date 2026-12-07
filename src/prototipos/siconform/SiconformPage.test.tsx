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
  localStorage.setItem(STORAGE + ".cenarios-v2", "1");
  localStorage.setItem(STORAGE + ".abertos-v2", "1");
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
it.each(["Setorial", "Conformidade", "Folha de Pagamento"])(
  "exibe Continuar Atendimento somente para a Folha no perfil %s",
  (area) => {
    const chamado = carregar().chamados.find(
      (item) => item.situacao === "Em Atendimento",
    )!;
    localStorage.setItem(STORAGE, JSON.stringify([chamado]));
    sessionStorage.setItem("sigep.siconform.area", area);
    abrir();
    expect(
      screen.getByRole("button", { name: `Abrir ${chamado.protocolo}` }),
    ).toBeTruthy();
    const continuar = screen.queryByRole("button", {
      name: `Continuar Atendimento ${chamado.protocolo}`,
    });
    expect(Boolean(continuar)).toBe(area === "Folha de Pagamento");
    if (continuar) {
      fireEvent.click(continuar);
      expect(
        screen.getByText("Responder ou movimentar solicitação"),
      ).toBeTruthy();
      expect(
        screen.getByRole("radio", { name: "Enviar para validação" }),
      ).toBeTruthy();
    }
  },
);
it.each(["Setorial", "Conformidade", "Folha de Pagamento"])(
  "reserva a análise de solicitações encaminhadas à Folha no perfil %s",
  (area) => {
    const chamado = carregar().chamados.find(
      (item) => item.situacao === "Encaminhado a Folha",
    )!;
    localStorage.setItem(STORAGE, JSON.stringify([chamado]));
    sessionStorage.setItem("sigep.siconform.area", area);
    abrir();
    const botao = screen.getByRole("button", {
      name: `Abrir ${chamado.protocolo}`,
    });
    expect(botao.querySelector(".pi-eye")).toBeTruthy();
    const analisar = screen.queryByRole("button", {
      name: `Analisar Solicitação ${chamado.protocolo}`,
    });
    expect(Boolean(analisar)).toBe(area === "Folha de Pagamento");
    fireEvent.click(botao);
    expect(
      screen.queryByText("Responder ou movimentar solicitação"),
    ).toBeNull();
    if (area === "Folha de Pagamento") {
      fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
      fireEvent.click(
        screen.getByRole("button", {
          name: `Analisar Solicitação ${chamado.protocolo}`,
        }),
      );
      expect(
        screen.getByRole("radio", { name: "Iniciar atendimento" }),
      ).toBeTruthy();
    }
  },
);
it("formata competência e CPF e remove caracteres não numéricos", () => {
  localStorage.setItem(STORAGE, "[]");
  abrir();
  fireEvent.click(screen.getByRole("button", { name: "Nova solicitação" }));
  preencher(/Competência/, "122026");
  expect((screen.getByLabelText(/Competência/) as HTMLInputElement).value).toBe(
    "12/2026",
  );
  preencher(/^CPF/, "123abc45678901");
  expect((screen.getByLabelText(/^CPF/) as HTMLInputElement).value).toBe(
    "123.456.789-01",
  );
  preencher(/Competência/, "abc");
  preencher(/^CPF/, "");
  expect((screen.getByLabelText(/Competência/) as HTMLInputElement).value).toBe(
    "",
  );
  expect((screen.getByLabelText(/^CPF/) as HTMLInputElement).value).toBe("");
});
it.each(["Setorial", "Conformidade", "Folha de Pagamento"])(
  "restringe editar e excluir à Setorial no perfil %s",
  (area) => {
    const aberto = carregar().chamados.find(
      (item) => item.situacao === "Aberto",
    )!;
    localStorage.setItem(STORAGE, JSON.stringify([aberto]));
    sessionStorage.setItem("sigep.siconform.area", area);
    abrir();
    const editar = screen.queryByRole("button", {
      name: `Editar ${aberto.protocolo}`,
    });
    const excluir = screen.queryByRole("button", {
      name: `Excluir ${aberto.protocolo}`,
    });
    expect(Boolean(editar)).toBe(area === "Setorial");
    expect(Boolean(excluir)).toBe(area === "Setorial");
  },
);
it("edita e exclui uma solicitação antes da análise e bloqueia as ações após iniciá-la", () => {
  const registros = carregar().chamados;
  const aberto = registros.find((item) => item.situacao === "Aberto")!;
  const analisado = registros.find((item) => item.situacao === "Em Analise")!;
  localStorage.setItem(STORAGE, JSON.stringify([aberto, analisado]));
  abrir();
  expect(
    screen.queryByRole("button", { name: `Editar ${analisado.protocolo}` }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: `Excluir ${analisado.protocolo}` }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: `Editar ${aberto.protocolo}` }),
  );
  preencher(/Assunto/, "Assunto corrigido antes da análise");
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
  const salvo = carregar().chamados.find((item) => item.id === aberto.id)!;
  expect(salvo.assunto).toBe("Assunto corrigido antes da análise");
  expect(salvo.protocolo).toBe(aberto.protocolo);
  expect(salvo.criadoEm).toBe(aberto.criadoEm);
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(
    screen.getByRole("button", { name: `Excluir ${aberto.protocolo}` }),
  );
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Excluir" }),
  );
  expect(carregar().chamados.some((item) => item.id === aberto.id)).toBe(false);
  expect(carregar().chamados.some((item) => item.id === analisado.id)).toBe(
    true,
  );
});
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
        : [
              "Encaminhado a Folha",
              "Em Atendimento",
              "Corrigido",
              "Concluido",
            ].includes(situacao)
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
    expect(secao).toBeNull();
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
it.each(["Setorial", "Folha de Pagamento"])(
  "permite à Conformidade abrir uma solicitação para %s",
  async (destino) => {
    localStorage.setItem(STORAGE, "[]");
    sessionStorage.setItem("sigep.siconform.area", "Conformidade");
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Nova solicitação" }));
    preencher(/Área de destino/, destino);
    preencher(/Assunto/, "Solicitação da Conformidade");
    preencher(/Prioridade/, "Alta");
    preencher(/Órgão\/Entidade/, "SEPLAG");
    preencher(/Número da folha/, "1");
    preencher(/Nome da folha/, "Folha normal");
    preencher(/Competência/, "12/2026");
    preencher(/Abrangência/, "Toda a folha");
    preencher(/Descrição da solicitação/, "Analisar os valores da folha.");
    const enviar = screen.getByRole("button", {
      name: destino === "Setorial" ? "Enviar à Setorial" : "Enviar à Folha",
    });
    expect((enviar as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(enviar);
    await waitFor(() =>
      expect(screen.getByText("Dados da solicitação")).toBeTruthy(),
    );
    const chamado = carregar().chamados[0];
    expect(chamado.historico[0].area).toBe("Conformidade");
    expect(chamado.responsavel).toBe(destino);
    expect(chamado.situacao).toBe(
      destino === "Setorial" ? "Aguardando Setorial" : "Encaminhado a Folha",
    );
  },
);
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
  preencher(/Prioridade/, "Alta");
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .value,
  ).toBe("ROBERTO JUNIOR");
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Iniciar análise" }));
  expect(
    (
      screen.getByRole("radio", {
        name: "Registrar mensagem",
      }) as HTMLInputElement
    ).checked,
  ).toBe(false);
  expect(
    (screen.getByLabelText(/Mensagem \/ Parecer/) as HTMLTextAreaElement)
      .required,
  ).toBe(false);
  preencher(/Mensagem \/ Parecer/, "Recebido para análise");
  fireEvent.click(screen.getByRole("button", { name: "Iniciar análise" }));
  fireEvent.click(screen.getByRole("radio", { name: "Encaminhar à Folha" }));
  expect(
    (
      screen.getByRole("radio", {
        name: "Encaminhar à Folha",
      }) as HTMLInputElement
    ).checked,
  ).toBe(true);
  expect(
    (screen.getByLabelText(/Orientação para a Folha/) as HTMLTextAreaElement)
      .placeholder,
  ).toBe("Informe as orientações para o encaminhamento...");
  expect(
    (screen.getByLabelText(/Orientação para a Folha/) as HTMLTextAreaElement)
      .required,
  ).toBe(true);
  expect(screen.queryByRole("combobox", { name: "Ação" })).toBeNull();
  preencher(/Orientação para a Folha/, "Encaminho para correção");
  fireEvent.click(screen.getByRole("button", { name: "Encaminhar à Folha" }));
  expect(carregar().chamados[0].responsavel).toBe("Folha de Pagamento");
  expect(
    screen.queryByRole("radio", { name: "Registrar mensagem" }),
  ).toBeNull();
  expect(screen.queryByText("Responder ou movimentar solicitação")).toBeNull();
  preencher("Área de atuação", "Folha de Pagamento");
  expect(
    screen.getByRole("radio", { name: "Iniciar atendimento" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("radio", { name: "Concluir solicitação" }),
  ).toBeNull();
  expect(carregar().chamados[0].historico).toHaveLength(4);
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
  sessionStorage.setItem("sigep.siconform.area", "Conformidade");
  abrir();
  const aberta = carregar().chamados.find((c) => c.situacao === "Aberto")!;
  fireEvent.click(
    screen.getByRole("button", {
      name: "Analisar Solicitação " + aberta.protocolo,
    }),
  );
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .value,
  ).toBe("ROBERTO JUNIOR");
  expect(
    (screen.getByLabelText(/Responsável pela Análise/) as HTMLInputElement)
      .disabled,
  ).toBe(true);
  preencher(/^Mensagem/, "Complemento a preservar");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("QuotaExceededError");
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar mensagem" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "Não foi possível salvar",
  );
  expect(screen.getByDisplayValue("Complemento a preservar")).toBeTruthy();
});
