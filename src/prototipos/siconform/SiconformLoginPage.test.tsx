// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SiconformLoginPage } from "./SiconformLoginPage";

afterEach(cleanup);

it("permite mostrar a senha e acessar a home pelo login demonstrativo", () => {
  render(
    <MemoryRouter initialEntries={["/prototipos/siconform/login"]}>
      <Routes>
        <Route
          path="/prototipos/siconform/login"
          element={<SiconformLoginPage />}
        />
        <Route
          path="/prototipos/siconform/inicio"
          element={<h1>Página Inicial</h1>}
        />
      </Routes>
    </MemoryRouter>,
  );
  const usuario = screen.getByLabelText(/Usuário/);
  const senha = screen.getByLabelText(/^Senha/);
  expect(senha.getAttribute("type")).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar senha" }));
  expect(senha.getAttribute("type")).toBe("text");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar senha" }));
  expect(senha.getAttribute("type")).toBe("password");
  fireEvent.change(usuario, { target: { value: "demonstracao" } });
  fireEvent.change(senha, { target: { value: "ficticia" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(screen.getByRole("heading", { name: "Página Inicial" })).toBeTruthy();
});
