// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { act } from "react";
import { SiconformPage } from "./SiconformPage";
import { useNotificacoes } from "./useNotificacoes";
import { criar, movimentar, STORAGE, vazio, type Chamado } from "./model";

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
function dados() {
  const itens: Chamado[] = [];
  for (let i = 0; i < 4; i++) {
    let item = criar(
      {
        ...vazio(),
        solicitante: "ROBERTO JUNIOR",
        orgao: "SEPLAG",
        assunto: `Ajuste ${i}`,
        numeroFolha: "1",
        nomeFolha: "Normal",
        competencia: "12/2026",
        escopo: "Toda a folha",
        descricao: "Conferir valores",
      },
      itens,
      "Setorial",
      `2026-12-0${i + 1}T12:00:00Z`,
    );
    item = movimentar(
      item,
      "Conformidade",
      "Analista",
      "",
      "analisar",
      [],
      `2026-12-0${i + 1}T13:00:00Z`,
    );
    item = movimentar(
      item,
      "Conformidade",
      "Analista",
      "Enviar comprovantes",
      "complementar",
      [],
      `2026-12-0${i + 1}T14:00:00Z`,
    );
    itens.push(item);
  }
  return itens;
}
function abrir(itens = dados(), rota = "/prototipos/siconform/notificacoes") {
  localStorage.setItem(STORAGE, JSON.stringify(itens));
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <Routes>
        <Route
          path="/prototipos/siconform/notificacoes"
          element={<SiconformPage key="notificacoes" notificacoes />}
        />
        <Route
          path="/prototipos/siconform/chamados"
          element={<SiconformPage key="lista" />}
        />
        <Route
          path="/prototipos/siconform/inicio"
          element={<SiconformPage key="inicio" inicio />}
        />
      </Routes>
    </MemoryRouter>,
  );
}
it("sincroniza leitura individual e coletiva entre central, sino e menu", () => {
  abrir();
  const central = screen.getByRole("region", {
    name: "Central de Notificações",
  });
  expect(
    screen.getByRole("button", { name: "Notificações: 12 não lidas" }),
  ).toBeTruthy();
  expect(
    within(screen.getByRole("link", { name: "Notificações" })).getByLabelText(
      "12 não lidas",
    ),
  ).toBeTruthy();
  fireEvent.click(
    within(central).getAllByRole("button", {
      name: /^Marcar como lida SC-/,
    })[0],
  );
  expect(
    screen.getByRole("button", { name: "Notificações: 11 não lidas" }),
  ).toBeTruthy();
  fireEvent.click(
    within(central).getByRole("button", { name: "Marcar todas como lidas" }),
  );
  expect(
    screen.getByRole("button", { name: "Notificações: 0 não lidas" }),
  ).toBeTruthy();
  fireEvent.click(within(central).getByRole("button", { name: /^Não lidas/ }));
  expect(
    screen.getByText("Tudo em dia! Você não possui notificações não lidas."),
  ).toBeTruthy();
  fireEvent.click(within(central).getByRole("button", { name: /^Lidas/ }));
  fireEvent.click(
    within(central).getAllByRole("button", {
      name: /^Marcar como não lida SC-/,
    })[0],
  );
  expect(
    screen.getByRole("button", { name: "Notificações: 1 não lidas" }),
  ).toBeTruthy();
});
it("abre o dropdown com cinco itens e fecha ao clicar fora ou pressionar Escape", () => {
  abrir();
  const sino = screen.getByRole("button", { name: /^Notificações:/ });
  fireEvent.click(sino);
  const painel = screen.getByRole("region", { name: "Notificações recentes" });
  expect(within(painel).getAllByRole("listitem")).toHaveLength(5);
  fireEvent.pointerDown(document.body);
  expect(
    screen.queryByRole("region", { name: "Notificações recentes" }),
  ).toBeNull();
  fireEvent.click(sino);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(
    screen.queryByRole("region", { name: "Notificações recentes" }),
  ).toBeNull();
});
it("preserva a leitura ao navegar e abre somente a consulta, sem movimentar", () => {
  const itens = dados();
  abrir(itens);
  fireEvent.click(screen.getByRole("button", { name: /^Notificações:/ }));
  const painel = screen.getByRole("region", { name: "Notificações recentes" });
  fireEvent.click(
    within(painel).getAllByRole("listitem")[0].querySelector("button")!,
  );
  expect(
    screen.getByRole("button", { name: "Notificações: 11 não lidas" }),
  ).toBeTruthy();
  expect(screen.queryByText("Responder ou movimentar solicitação")).toBeNull();
  expect(JSON.parse(localStorage.getItem(STORAGE)!)).toEqual(itens);
  fireEvent.click(screen.getByRole("link", { name: /^Notificações/ }));
  expect(
    screen.getByRole("region", { name: "Central de Notificações" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Notificações: 11 não lidas" }),
  ).toBeTruthy();
});
it("combina os filtros e permite paginar e limpar a busca", () => {
  abrir();
  const central = screen.getByRole("region", {
    name: "Central de Notificações",
  });
  expect(within(central).getAllByRole("listitem")).toHaveLength(10);
  fireEvent.click(within(central).getByRole("button", { name: "Next Page" }));
  expect(within(central).getAllByRole("listitem")).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("Buscar notificação"), {
    target: { value: "comprovantes" },
  });
  expect(within(central).getAllByRole("listitem")).toHaveLength(4);
  fireEvent.change(screen.getByLabelText("Período inicial"), {
    target: { value: "2026-12-04" },
  });
  expect(within(central).getAllByRole("listitem")).toHaveLength(1);
  fireEvent.change(screen.getByLabelText("Tipo de movimentação"), {
    target: { value: "conclusao" },
  });
  expect(
    screen.getByText(
      "Nenhuma notificação encontrada para os filtros selecionados.",
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
  expect(within(central).getAllByRole("listitem")).toHaveLength(10);
});
it("exibe o estado sem notificações e mantém o sino na home", () => {
  abrir([], "/prototipos/siconform/inicio");
  fireEvent.click(screen.getByRole("button", { name: /^Notificações:/ }));
  expect(
    screen.getByText(
      "Você ainda não possui notificações. As movimentações das suas solicitações serão exibidas aqui.",
    ),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("link", { name: "Ver todas as notificações" }),
  );
  expect(
    screen.getByRole("heading", { name: "Central de Notificações" }),
  ).toBeTruthy();
});
it("isola leitura por usuário, respeita a área e conserva o histórico recebido", () => {
  const itens = dados();
  const primeiro = renderHook(() =>
    useNotificacoes(itens, "Setorial", { nome: "ROBERTO JUNIOR" }),
  );
  act(() => primeiro.result.current.marcarTodas());
  primeiro.unmount();
  const segundo = renderHook(() =>
    useNotificacoes(itens, "Conformidade", { nome: "Analista" }),
  );
  expect(segundo.result.current.naoLidas).toBe(8);
  expect(
    segundo.result.current.itens.every(
      (item) => item.destino === "Conformidade",
    ),
  ).toBe(true);
  segundo.unmount();
  const retorno = renderHook(() =>
    useNotificacoes([], "Setorial", { nome: "ROBERTO JUNIOR" }),
  );
  expect(retorno.result.current.itens).toHaveLength(12);
  expect(retorno.result.current.naoLidas).toBe(0);
});

it("recebe novas movimentações sem duplicar e não transfere leitura ao trocar usuário", () => {
  const itens = dados();
  const hook = renderHook(
    ({ registros, nome }) =>
      useNotificacoes(registros, "Conformidade", { nome }),
    {
      initialProps: { registros: itens, nome: "ROBERTO JUNIOR" },
    },
  );
  act(() => hook.result.current.marcarTodas());
  hook.rerender({ registros: itens, nome: "Analista" });
  expect(hook.result.current.naoLidas).toBe(8);
  hook.rerender({ registros: itens, nome: "ROBERTO JUNIOR" });
  expect(hook.result.current.naoLidas).toBe(0);
  const atualizado = movimentar(
    itens[0],
    "Setorial",
    "ROBERTO JUNIOR",
    "Documentos enviados.",
    "responder",
  );
  hook.rerender({
    registros: [atualizado, ...itens.slice(1)],
    nome: "ROBERTO JUNIOR",
  });
  expect(hook.result.current.naoLidas).toBe(1);
  expect(hook.result.current.itens).toHaveLength(13);
  hook.rerender({
    registros: [atualizado, ...itens.slice(1)],
    nome: "ROBERTO JUNIOR",
  });
  expect(hook.result.current.itens).toHaveLength(13);
});
