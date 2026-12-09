import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BotaoSeplag } from "@componentes/Botao";
import logoAcesso from "../../assets/img/LOGO SEPLAG - AZUL (T) VAZADO.svg";
import logoSiconform from "./logo-siconform-transparente.png";
import "./siconformLogin.css";

export function SiconformLoginPage() {
  const navigate = useNavigate();
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarRecuperacao, setMostrarRecuperacao] = useState(false);
  function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      sessionStorage.removeItem("sigep.siconform.periodo-gerencial");
    } catch {
      /* O acesso não depende do armazenamento. */
    }
    navigate("/prototipos/siconform/inicio");
  }
  return (
    <main className="sc-login">
      <section className="sc-login-acesso" aria-labelledby="sc-login-titulo">
        <img
          className="sc-login-logo-acesso"
          src={logoAcesso}
          alt="SEPLAG — Governo de Mato Grosso"
        />
        <div className="sc-login-painel">
          <h2 id="sc-login-titulo">Acessar o SICONFORME</h2>
          <p>Informe seus dados para continuar.</p>
          <form onSubmit={entrar}>
            <label htmlFor="sc-login-usuario">
              Usuário <span>*</span>
            </label>
            <input
              id="sc-login-usuario"
              name="usuario"
              defaultValue="roberto.junior"
              autoComplete="off"
              placeholder="Informe seu usuário"
              required
              pattern=".*\S.*"
            />
            <label htmlFor="sc-login-senha">
              Senha <span>*</span>
            </label>
            <div className="sc-login-senha">
              <input
                id="sc-login-senha"
                name="senha"
                defaultValue="Siconform123!"
                type={mostrarSenha ? "text" : "password"}
                autoComplete="off"
                placeholder="Informe sua senha"
                required
              />
              <button
                type="button"
                onClick={() => setMostrarSenha(!mostrarSenha)}
                aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={mostrarSenha}
              >
                <i
                  className={mostrarSenha ? "pi pi-eye-slash" : "pi pi-eye"}
                  aria-hidden="true"
                />
              </button>
            </div>
            <button
              className="sc-login-esqueci-senha"
              type="button"
              aria-expanded={mostrarRecuperacao}
              aria-controls="sc-login-recuperacao"
              onClick={() => setMostrarRecuperacao(!mostrarRecuperacao)}
            >
              Esqueci minha senha
            </button>
            {mostrarRecuperacao && (
              <p
                id="sc-login-recuperacao"
                className="sc-login-recuperacao"
                role="status"
              >
                A recuperação de senha estará disponível no sistema oficial.
                Neste protótipo, use usuário e senha fictícios para acessar.
              </p>
            )}
            <BotaoSeplag type="submit" label="Entrar" />
          </form>
          <Link className="sc-login-voltar" to="/">
            Voltar ao portal
          </Link>
        </div>
      </section>
      <section className="sc-login-apresentacao" aria-label="SICONFORME">
        <div className="sc-login-marca">
          <img
            className="sc-login-escudo"
            src={logoSiconform}
            alt="Logo do SICONFORME"
          />
          <div className="sc-login-identidade">
            <p className="sc-login-sigla">SICONFORME</p>
            <h1>Sistema Inteligente de Conformidade</h1>
            <p>
              Registre solicitações, acompanhe as análises e mantenha a
              conformidade da folha de pagamento.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
