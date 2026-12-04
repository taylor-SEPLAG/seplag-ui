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
import { carregar, STORAGE } from "./model";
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
  expect(screen.getByText("Encaminho para correção")).toBeTruthy();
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
