// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { SiconformShell } from "./SiconformShell";
afterEach(cleanup);
const open = (path = "/prototipos/siconform/inicio") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SiconformShell
        nomeSistema="SICONFORME"
        nomeApresentacao="ROBERTO JUNIOR"
        avatarSrc="/avatar.png"
        area="Setorial"
        menuItems={[
          {
            label: "Página Inicial",
            to: "/prototipos/siconform/inicio",
            icon: "pi pi-home",
          },
        ]}
      >
        <p>Conteúdo do sistema</p>
      </SiconformShell>
    </MemoryRouter>,
  );
it("separa opções da conta do menu funcional e abre o perfil", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: /ROBERTO JUNIOR/ }));
  fireEvent.click(screen.getByRole("button", { name: "Meu perfil" }));
  expect(
    screen.getByRole("heading", { name: "Informações pessoais" }),
  ).toBeTruthy();
  expect(screen.queryByText("Conteúdo do sistema")).toBeNull();
});
it("habilita a alteração apenas com requisitos e confirmação válidos", () => {
  open("/prototipos/siconform/inicio?conta=seguranca");
  const submit = screen.getByRole("button", {
    name: "Alterar senha",
  }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Senha atual"), {
    target: { value: "Atual123!" },
  });
  fireEvent.change(screen.getByLabelText("Nova senha"), {
    target: { value: "Nova123!" },
  });
  fireEvent.change(screen.getByLabelText("Confirmar nova senha"), {
    target: { value: "Nova123!" },
  });
  expect(submit.disabled).toBe(false);
  fireEvent.click(submit);
  expect(screen.getByRole("status").textContent).toContain(
    "Simulação concluída",
  );
});
it("permite mostrar e ocultar a senha", () => {
  open("/prototipos/siconform/inicio?conta=seguranca");
  const input = screen.getByLabelText("Senha atual") as HTMLInputElement;
  expect(input.type).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar senha atual" }));
  expect(input.type).toBe("text");
});

it('salva email e telefone e atualiza o menu da conta',()=>{
  localStorage.clear();
  open('/prototipos/siconform/inicio?conta=perfil');
  fireEvent.change(screen.getByLabelText('E-mail'),{target:{value:'roberto@example.com'}});
  fireEvent.change(screen.getByLabelText('Telefone'),{target:{value:'(65) 99999-9999'}});
  fireEvent.click(screen.getByRole('button',{name:'Salvar alterações'}));
  expect(screen.getByRole('status').textContent).toContain('Perfil atualizado');
  expect(JSON.parse(localStorage.getItem('siconform.profile:roberto junior')!).phone).toBe('(65) 99999-9999');
  fireEvent.click(screen.getByRole('button',{name:/ROBERTO JUNIOR/}));
  expect(screen.getByText('roberto@example.com')).toBeTruthy();
});
