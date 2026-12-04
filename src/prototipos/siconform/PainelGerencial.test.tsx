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
    screen.getByRole("heading", { name: "Painel gerencial" }),
  ).toBeTruthy();
  const nav = screen.getByRole("navigation", {
    name: "Menu principal do SIGEP",
  });
  const links = within(nav)
    .getAllByRole("link")
    .map((a) => a.textContent);
  expect(links.indexOf("Painel gerencial")).toBeLessThan(
    links.indexOf("Solicitações da Conformidade"),
  );
  expect(
    screen.getByRole("heading", { name: "Solicitações por situação" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Ver solicitações" }));
  expect(screen.getByRole("heading", { name: "Solicitações" })).toBeTruthy();
  expect(screen.getAllByRole("row")).toHaveLength(9);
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
  expect(within(card).getByText("3")).toBeTruthy();
  fireEvent.click(card);
  expect(
    (screen.getByLabelText("Área responsável") as HTMLSelectElement).value,
  ).toBe("Conformidade");
  expect(screen.getAllByRole("row")).toHaveLength(4);
});
