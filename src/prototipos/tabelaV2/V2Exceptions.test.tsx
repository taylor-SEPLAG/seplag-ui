// @vitest-environment jsdom
import {
  render,
  screen,
  fireEvent,
  cleanup,
  within,
} from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import { V2Exceptions, V2CloseExceptionModal } from "./V2Exceptions";
import { v2Seed, v2Create, v2CloseException } from "./v2Store";
afterEach(cleanup);
function data() {
  const parent = structuredClone(v2Seed()[1]);
  const result = v2Create([parent], {
    ...parent,
    kind: "excecao",
    parentId: parent.id,
    perfil: "Auditoria",
  });
  if (!result.ok) throw Error(result.message);
  return { parent, result };
}
it("exibe exceções sem filtro de situação nem campos herdados", () => {
  const { parent, result } = data();
  const closed = v2CloseException(
    result.records,
    result.record.id,
    "2026-10-01",
    "Motivo",
  );
  if (!closed.ok) throw Error(closed.message);
  render(
    <V2Exceptions
      parent={parent}
      exceptions={[closed.record]}
      actions={() => null}
    />,
  );
  const table = screen.getByRole("table");
  expect(
    within(table).queryByRole("columnheader", { name: "Tipo(s) de Vínculo" }),
  ).toBeNull();
  expect(screen.queryByRole("combobox", {name:"Situação"})).toBeNull();
  expect(within(table).getByText("Auditoria")).toBeTruthy();
});
it("contextualiza e valida o encerramento", () => {
  const { result } = data();
  render(
    <V2CloseExceptionModal
      record={result.record}
      records={result.records}
      onClose={() => {}}
      onSaved={() => {}}
    />,
  );
  expect(
    screen.getByRole("dialog", { name: "Encerrar Tabela de Exceção" }),
  ).toBeTruthy();
  expect(
    (screen.getByLabelText(/Data de Encerramento/) as HTMLInputElement)
      .required,
  ).toBe(true);
  expect(
    (screen.getByLabelText(/Justificativa/) as HTMLTextAreaElement).required,
  ).toBe(true);
});

it('pagina as exceções e reinicia ao alterar a quantidade por página',()=>{
 const {parent,result}=data();
 const exceptions=Array.from({length:12},(_,index)=>({...result.record,id:'exception-'+index,tableNumber:100+index,perfil:'Perfil '+index}));
 render(<V2Exceptions parent={parent} exceptions={exceptions} actions={()=>null}/>);
 const table=screen.getByRole('table');
 expect(within(table).getAllByRole('row')).toHaveLength(11);
 fireEvent.click(screen.getByRole('button',{name:'Próxima página'}));
 expect(within(table).getAllByRole('row')).toHaveLength(3);
 expect(within(table).getByText('Perfil 10')).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Itens por página'),{target:{value:'20'}});
 expect(within(table).getAllByRole('row')).toHaveLength(13);
 expect((screen.getByRole('button',{name:'Página anterior'}) as HTMLButtonElement).disabled).toBe(true);
});
