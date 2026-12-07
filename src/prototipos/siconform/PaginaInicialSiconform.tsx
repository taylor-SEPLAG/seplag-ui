import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { type Area, type Chamado, USUARIO_SICONFORM_LOGADO } from "./model";
import {
  dadosOperacionais,
  type ConsultaRecente,
  type UsuarioOperacional,
} from "./homeModel";
import "./siconformHome.css";
import { FluxoCompletoSiconform } from "./FluxoCompletoSiconform";
import corujaApontando from "./coruja-apontando.png";

const listagem = "/prototipos/siconform/chamados";
const destino = (filtros: Record<string, string>) =>
  `${listagem}?${new URLSearchParams(filtros)}`;
export function PaginaInicialSiconform({
  chamados,
  area,
  consultas,
  novo,
  podeGravar,
  usuario = USUARIO_SICONFORM_LOGADO,
}: {
  chamados: Chamado[];
  area: Area;
  consultas: ConsultaRecente[];
  abrir: (chamado: Chamado, consulta?: boolean) => void;
  novo: () => void;
  podeGravar: boolean;
  usuario?: UsuarioOperacional;
}) {
  const agora = useMemo(() => new Date(), [chamados, consultas]);
  const home = dadosOperacionais(
    chamados,
    area,
    usuario,
    consultas,
    agora.getTime(),
  );
  const [fluxoAberto, setFluxoAberto] = useState(false);
  const pendenciasUrl = destino({ responsavel: area, andamento: "1" });
  const minhasUrl = destino({ minhas: "1", incluirArea: area });
  return (
    <div className="sc-home">
      <header className="sc-home-cabecalho">
        <div className="sc-home-boas-vindas">
          <h1>
            Olá, Servidor(a)! <span aria-hidden="true">👋</span>
          </h1>
          <p>
            Acompanhe suas solicitações e acesse rapidamente as principais
            funcionalidades do SICONFORME.
          </p>
        </div>
      </header>
      <div className="sc-home-destaques">
        <Link
          className="sc-home-destaque sc-home-destaque--solicitacoes"
          to={minhasUrl}
        >
          <span className="sc-home-destaque-icone">
            <i className="pi pi-comments" aria-hidden="true" />
          </span>
          <div>
            <h2>Minhas solicitações</h2>
            <strong>
              {home.pendentes.length
                ? `${home.pendentes.length} ${home.pendentes.length === 1 ? "solicitação requer" : "solicitações requerem"} sua atenção`
                : "Nenhuma solicitação aguardando sua atuação"}
            </strong>
            <p>Consulte solicitações abertas, pendências e movimentações.</p>
            <span className="sc-home-destaque-acao">
              Ver solicitações
              <i className="pi pi-arrow-right" aria-hidden="true" />
            </span>
          </div>
        </Link>
        {home.criticas > 0 ? (
          <Link
            className="sc-home-destaque sc-home-destaque--pendencias"
            to={pendenciasUrl}
          >
            <span className="sc-home-destaque-icone">
              <i className="pi pi-exclamation-triangle" aria-hidden="true" />
            </span>
            <div>
              <h2>Pendências importantes</h2>
              <strong>
                {home.aguardandoResposta > 0
                  ? `${home.aguardandoResposta} aguardando sua resposta`
                  : `${home.criticas} ${home.criticas === 1 ? "solicitação precisa" : "solicitações precisam"} de atenção`}
              </strong>
              <p>Existem solicitações que precisam de atuação da sua área.</p>
              <span className="sc-home-destaque-acao">
                Ver pendências
                <i className="pi pi-arrow-right" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ) : (
          <article className="sc-home-destaque sc-home-destaque--emdia">
            <span className="sc-home-destaque-icone">
              <i className="pi pi-check-circle" aria-hidden="true" />
            </span>
            <div>
              <h2>Tudo em dia</h2>
              <strong>Nenhuma pendência crítica na sua área.</strong>
              <p>
                Você está em dia com as solicitações sob sua responsabilidade.
              </p>
            </div>
          </article>
        )}
      </div>
      <section
        className="sc-home-acesso"
        aria-labelledby="sc-home-acesso-titulo"
      >
        <div className="sc-home-acesso-titulo">
          <h2 id="sc-home-acesso-titulo">Acesso rápido</h2>
          <p>Acesse as principais funcionalidades do SICONFORME.</p>
        </div>
        <nav className="sc-home-atalhos" aria-label="Acesso rápido">
          <button
            type="button"
            className="sc-home-atalho sc-home-atalho--novo"
            onClick={novo}
            disabled={!podeGravar || area === "Folha de Pagamento"}
            title={
              area === "Folha de Pagamento"
                ? "A abertura de solicitações está disponível para Setorial e Conformidade."
                : undefined
            }
          >
            <span className="sc-home-atalho-icone">
              <i className="pi pi-plus" aria-hidden="true" />
            </span>
            <span className="sc-home-atalho-conteudo">
              <strong>Nova solicitação</strong>
              <span>Abra uma nova solicitação para análise.</span>
              <small>
                Acessar
                <i className="pi pi-arrow-right" aria-hidden="true" />
              </small>
            </span>
          </button>
          <Link className="sc-home-atalho sc-home-atalho--gestao" to={listagem}>
            <span className="sc-home-atalho-icone">
              <i className="pi pi-comments" aria-hidden="true" />
            </span>
            <span className="sc-home-atalho-conteudo">
              <strong>Gestão de Solicitações</strong>
              <span>Consulte, responda e acompanhe solicitações.</span>
              <small>
                Acessar
                <i className="pi pi-arrow-right" aria-hidden="true" />
              </small>
            </span>
          </Link>
          <Link
            className="sc-home-atalho sc-home-atalho--painel"
            to="/prototipos/siconform"
          >
            <span className="sc-home-atalho-icone">
              <i className="pi pi-chart-bar" aria-hidden="true" />
            </span>
            <span className="sc-home-atalho-conteudo">
              <strong>Painel Gerencial</strong>
              <span>Acompanhe indicadores e análises das solicitações.</span>
              <small>
                Acessar
                <i className="pi pi-arrow-right" aria-hidden="true" />
              </small>
            </span>
          </Link>
        </nav>
      </section>
      <div className="sc-home-introducao-com-mascote">
        <div className="sc-home-mascote-visual">
          <span className="sc-home-coruja-sombra" aria-hidden="true" />
          <div className="sc-home-coruja-movimento">
            <img
              className="sc-home-coruja-guia"
              src={corujaApontando}
              alt="Coruja do SICONFORME apontando para a explicação do sistema"
              loading="lazy"
              decoding="async"
            />
            <svg
              className="sc-home-coruja-destaque"
              viewBox="0 0 80 55"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M16 43 L8 29 M36 34 L40 10 M57 40 L72 28"
                fill="none"
                stroke="#36b928"
                strokeWidth="8"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
        <section
          className="sc-home-introducao"
          aria-labelledby="sc-home-introducao-titulo"
        >
          <header>
            <div className="sc-home-introducao-titulo">
              <i className="pi pi-clone" aria-hidden="true" />
              <div>
                <h2 id="sc-home-introducao-titulo">
                  Como funciona o SICONFORME?
                </h2>
                <p>
                  O SICONFORME (Sistema Inteligente de Conformidade) é um portal
                  de chamados para solicitação de ajustes da folha de pagamento.
                  Nele, a área Setorial registra ou responde solicitações, a
                  Conformidade analisa e direciona o atendimento, e a Folha de
                  Pagamento realiza os ajustes quando necessário.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="sc-home-fluxo-detalhes"
              onClick={() => setFluxoAberto(true)}
            >
              Entenda o fluxo completo{" "}
              <i className="pi pi-arrow-right" aria-hidden="true" />
            </button>
          </header>
          <div className="sc-home-fluxo-resumido">
            <ol className="sc-home-etapas">
              {[
                {
                  titulo: "Setorial",
                  descricao:
                    "Abre a solicitação, envia informações e responde pedidos de complemento.",
                  icone: "pi pi-users",
                },
                {
                  titulo: "Conformidade",
                  descricao:
                    "Analisa a demanda, define a prioridade e decide os encaminhamentos.",
                  icone: "pi pi-file-check",
                },
                {
                  titulo: "Folha de Pagamento",
                  descricao:
                    "Realiza os ajustes encaminhados e devolve o resultado para validação.",
                  icone: "pi pi-database",
                },
              ].map((etapa, indice) => (
                <li key={etapa.titulo}>
                  <span className="sc-home-etapa-icone">
                    <i className={etapa.icone} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>
                      {indice + 1}. {etapa.titulo}
                    </strong>
                    <p>{etapa.descricao}</p>
                  </div>
                  {indice === 0 && (
                    <span
                      className="sc-home-retorno-setorial"
                      role="img"
                      aria-label="Retorno da Conformidade para a Setorial para complemento ou parecer"
                      title="Retorno para complemento ou parecer"
                    />
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
      <FluxoCompletoSiconform
        visible={fluxoAberto}
        fechar={() => setFluxoAberto(false)}
      />
    </div>
  );
}
