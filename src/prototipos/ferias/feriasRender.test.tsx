// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PrototiposFeriasPage } from "./FeriasPages";
import { menuGestaoPessoas } from "../PrototiposPage";

afterEach(() => { cleanup(); localStorage.clear(); });
it("renderiza a concessão de férias com registros, tags de situação e paginação", () => {
  localStorage.clear();
  render(<MemoryRouter><PrototiposFeriasPage /></MemoryRouter>);
  expect(screen.getAllByRole("table").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Agendada", { selector: ".prototype-ferias-badge" }).length).toBeGreaterThan(0);
  expect(document.querySelector(".p-paginator")).toBeTruthy();
});

// CA09: lançar uma nova solicitação é ação exclusiva do perfil Gestor — o Aprovador só
// valida/reprova/exclui, nunca lança (mesma regra do painel de calendário).
it("CA09 — oculta 'Nova solicitação de férias' para o perfil Aprovador", () => {
  localStorage.clear();
  render(<MemoryRouter><PrototiposFeriasPage /></MemoryRouter>);

  expect(screen.getByRole("button", { name: /Nova solicitação de férias/i })).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Visualizando como"), { target: { value: "DRE / RH Central" } });

  expect(screen.queryByRole("button", { name: /Nova solicitação de férias/i })).toBeNull();
});

// Aprovações saiu das abas e virou o item "Aprovações de Férias" do menu lateral.
it("Gestão de Férias não tem mais a aba Aprovações, nem para o Aprovador", () => {
  localStorage.setItem("prototype-ferias-perfil", "DRE / RH Central");
  render(<MemoryRouter><PrototiposFeriasPage /></MemoryRouter>);
  expect(screen.getByRole("button", { name: "Gestão" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Substituições" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Aprovações/ })).toBeNull();
});

it("menu lateral tem 'Aprovações de Férias' logo após 'Concessão de Férias'", () => {
  const filhos = menuGestaoPessoas.find((m) => m.label === "Direitos e Benefícios")!.items!;
  const indice = filhos.findIndex((m) => m.label === "Concessão de Férias");
  expect(filhos[indice + 1]).toMatchObject({ label: "Aprovações de Férias", to: "/prototipos/sigep/aprovacoes-ferias", visibleOnMenu: true });
});

it("página Aprovações de Férias mostra só a lista de aprovação, sem as abas", () => {
  localStorage.setItem("prototype-ferias-perfil", "DRE / RH Central");
  render(<MemoryRouter><PrototiposFeriasPage pagina="aprovacoes" /></MemoryRouter>);
  expect(screen.getAllByText("Aprovações de Férias").length).toBeGreaterThan(0);
  expect(screen.getByRole("table", { name: "Solicitações de férias para aprovação" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Substituições" })).toBeNull();
});

it("página Aprovações de Férias orienta o Gestor a trocar para o perfil Aprovador", () => {
  localStorage.setItem("prototype-ferias-perfil", "RH / Gestão de Pessoas");
  render(<MemoryRouter><PrototiposFeriasPage pagina="aprovacoes" /></MemoryRouter>);
  expect(screen.getByText(/feitas pelo perfil Aprovador/)).toBeTruthy();
  expect(screen.queryByRole("table", { name: "Solicitações de férias para aprovação" })).toBeNull();
});
