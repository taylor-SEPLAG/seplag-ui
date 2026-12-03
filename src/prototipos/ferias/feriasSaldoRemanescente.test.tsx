// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { FormularioColetiva } from "./FeriasPages";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const linhaDe = (nome: string) => screen.getByText(nome).closest("tr") as HTMLTableRowElement;
const abrirParcelas = () => fireEvent.click(screen.getByRole("tab", { name: /Parcelas & Alertas/ }));

// US302 RN007 + US305 CA02: saldo 45 libera Julho (15), Janeiro (30) e Julho+Janeiro.
/** Primeira linha da grade com a situação de lotação, saldo indicado e sem erro (checkbox habilitado). */
const primeiraLinhaElegivel = (situacao: string, saldo: string) => {
  const linha = screen.getAllByRole("row").slice(1).find((tr) => {
    const celulas = within(tr).queryAllByRole("cell");
    const checkbox = within(tr).queryByRole("checkbox") as HTMLInputElement | null;
    return celulas.some((c) => c.textContent === situacao)
      // UNEMAT exibe "45 dias · a confirmar": aceita o sufixo.
      && celulas.some((c) => c.textContent?.trim().startsWith(saldo))
      && checkbox && !checkbox.disabled;
  });
  if (!linha) throw new Error(`Nenhuma linha elegível "${situacao}" com saldo ${saldo}`);
  return linha as HTMLTableRowElement;
};
const nomeDa = (linha: HTMLTableRowElement) => (linha.querySelector("strong") as HTMLElement).textContent as string;

it("Coletiva SEDUC, professor Em escola com saldo 45: Julho, Janeiro e os dois juntos ficam liberados", () => {
  render(<FormularioColetiva onCancelar={vi.fn()} onSalvar={vi.fn()} />);

  const linha1 = primeiraLinhaElegivel("Em escola", "45 dias");
  const nome = nomeDa(linha1);
  fireEvent.click(within(linha1).getByRole("checkbox"));
  abrirParcelas();

  const [julho, janeiro] = within(linhaDe(nome)).getAllByRole("checkbox") as HTMLInputElement[];
  expect(julho.disabled).toBe(false);
  expect(janeiro.disabled).toBe(false);

  fireEvent.click(julho); // sobra 30
  expect(julho.checked).toBe(true);
  expect(janeiro.disabled).toBe(false);
  fireEvent.click(janeiro); // sobra 0
  expect(janeiro.checked).toBe(true);

  // Janeiro primeiro (sobra 15) e depois Julho (sobra 0).
  fireEvent.click(julho);
  expect(julho.checked).toBe(false);
  expect(julho.disabled).toBe(false);
});

it("Coletiva UNEMAT, docente Em unidade universitária com saldo 45: Julho, Janeiro e os dois juntos ficam liberados", () => {
  render(<FormularioColetiva onCancelar={vi.fn()} onSalvar={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Perfil de demonstração *"), { target: { value: "GESTAO_UNEMAT" } });

  const linha1 = primeiraLinhaElegivel("Em unidade universitária", "45 dias");
  const nome = nomeDa(linha1);
  fireEvent.click(within(linha1).getByRole("checkbox"));
  abrirParcelas();

  const [julho, janeiro] = within(linhaDe(nome)).getAllByRole("checkbox") as HTMLInputElement[];
  expect(julho.disabled).toBe(false);
  expect(janeiro.disabled).toBe(false);
  fireEvent.click(julho);
  expect(janeiro.disabled).toBe(false);
  fireEvent.click(janeiro);
  expect(julho.checked && janeiro.checked).toBe(true);
});

// Item 5: checkbox desabilitado com a dica, no Lote e na Coletiva.
it("Lote: desabilita a duração que deixaria sobra inválida e mostra a dica da RN007", () => {
  render(<FormularioColetiva onCancelar={vi.fn()} onSalvar={vi.fn()} modoAgendamentoLote />);
  // No Lote, quem está OK já vem incluído (US306 CA08): basta achar uma linha OK com saldo 30.
  const nome = nomeDa(primeiraLinhaElegivel("Em escola", "30 dias"));
  abrirParcelas();

  const [dez, quinze, vinte, trinta] = within(linhaDe(nome)).getAllByRole("checkbox") as HTMLInputElement[];
  fireEvent.click(dez); // saldo 30 → restam 20
  expect(dez.checked).toBe(true);

  expect(quinze.disabled).toBe(true);
  expect(quinze.title).toBe("Deixaria saldo remanescente de 5 dias; o saldo restante deve ser 0 ou de no mínimo 10 dias.");
  expect(trinta.disabled).toBe(true);
  expect(trinta.title).toBe("Ultrapassaria o saldo restante de 20 dias");
  expect(vinte.disabled).toBe(false); // 10+20 fecha o saldo
});

it("Coletiva: desabilita a segunda etapa quando passaria do saldo restante e mostra a dica", () => {
  render(<FormularioColetiva onCancelar={vi.fn()} onSalvar={vi.fn()} />);
  fireEvent.click(within(linhaDe("Rafael Monteiro Costa")).getByRole("checkbox")); // Fora da escola, saldo 30
  abrirParcelas();

  const [julho, janeiro] = within(linhaDe("Rafael Monteiro Costa")).getAllByRole("checkbox") as HTMLInputElement[];
  fireEvent.click(julho); // restam 15
  expect(julho.checked).toBe(true);
  expect(janeiro.disabled).toBe(true);
  expect(janeiro.title).toBe("Ultrapassaria o saldo restante de 15 dias");
});
