import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BotaoSeplag } from "@componentes/Botao";
import { ModalMensagemSeplag } from "@componentes/ModalMensagem";
import { type Area, type Chamado, USUARIO_SICONFORM_LOGADO } from "./model";
import { dataMovimentacao } from "./dashboardModel";
import {
  avisosSiconform,
  dadosOperacionais,
  type AvisoSiconform,
  type ConsultaRecente,
  type UsuarioOperacional,
} from "./homeModel";
import "./siconformHome.css";
import { FluxoCompletoSiconform } from "./FluxoCompletoSiconform";

const listagem = "/prototipos/siconform/chamados";
const destino = (filtros: Record<string, string>) =>
  `${listagem}?${new URLSearchParams(filtros)}`;
const tiposAvisos = {
  urgente: { nome: "Urgente", icone: "pi pi-exclamation-triangle" },
  informativo: { nome: "Informativo", icone: "pi pi-info-circle" },
  regra: { nome: "Regra", icone: "pi pi-book" },
  atualizacao: { nome: "Atualização", icone: "pi pi-refresh" },
};
function SecaoInicio({
  titulo,
  descricao,
  icone,
  acao,
  children,
  classe = "",
}: {
  titulo: string;
  descricao: string;
  icone: string;
  acao?: ReactNode;
  children: ReactNode;
  classe?: string;
}) {
  return (
    <section className={`sc-home-secao ${classe}`} aria-label={titulo}>
      <header>
        <div className="sc-home-secao-titulo">
          <i className={icone} aria-hidden="true" />
          <div>
            <h2>{titulo}</h2>
            <p>{descricao}</p>
          </div>
        </div>
        {acao}
      </header>
      {children}
    </section>
  );
}
function TagSituacao({ chamado }: { chamado: Chamado }) {
  return (
    <span
      className={`sc-tag sc-tag--${chamado.situacao === "Concluido" ? "sucesso" : chamado.situacao === "Cancelado" ? "perigo" : chamado.situacao === "Aguardando Setorial" ? "alerta" : "azul"}`}
    >
      {chamado.situacao}
    </span>
  );
}
function TagPrioridade({ chamado }: { chamado: Chamado }) {
  return (
    <span
      className={`sc-tag ${chamado.prioridade ? `sc-tag-prioridade--${chamado.prioridade.toLocaleLowerCase("pt-BR").replace("é", "e")}` : "sc-tag--neutro"}`}
    >
      {chamado.prioridade || "A definir"}
    </span>
  );
}

export function PaginaInicialSiconform({
  chamados,
  area,
  consultas,
  abrir,
  novo,
  podeGravar,
  usuario = USUARIO_SICONFORM_LOGADO,
  avisos = avisosSiconform,
}: {
  chamados: Chamado[];
  area: Area;
  consultas: ConsultaRecente[];
  abrir: (chamado: Chamado, consulta?: boolean) => void;
  novo: () => void;
  podeGravar: boolean;
  usuario?: UsuarioOperacional;
  avisos?: AvisoSiconform[];
}) {
  const agora = useMemo(() => new Date(), [chamados, consultas]);
  const home = dadosOperacionais(
    chamados,
    area,
    usuario,
    consultas,
    agora.getTime(),
  );
  const [avisoId, setAvisoId] = useState<string>();
  const [fluxoAberto, setFluxoAberto] = useState(false);
  const aviso = avisos.find((item) => item.id === avisoId);
  const pendenciasUrl = destino({ responsavel: area, andamento: "1" });
  const minhasUrl = destino({ minhas: "1", incluirArea: area });
  const ultimosAvisos = [...avisos]
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 3);
  const dataAviso = (data: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeZone: "America/Cuiaba",
    }).format(new Date(data));
  return (
    <div className="sc-home">
      <header className="sc-home-cabecalho">
        <div className="sc-home-boas-vindas">
          <h1>
            Olá, Servidor(a)! <span aria-hidden="true">👋</span>
          </h1>
          <p>
            Acompanhe suas solicitações e acesse rapidamente as principais
            funcionalidades do SICONFORM.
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
                O SICONFORM centraliza solicitações relacionadas à conformidade
                da folha, permitindo registrar, acompanhar e tratar demandas
                entre Setorial, Conformidade e Folha de Pagamento.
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
        <ol className="sc-home-etapas">
          {[
            {
              titulo: "Setorial",
              descricao: "Abre ou responde a solicitação",
              icone: "pi pi-users",
            },
            {
              titulo: "Conformidade",
              descricao: "Analisa e trata a demanda",
              icone: "pi pi-file-check",
            },
            {
              titulo: "Folha de Pagamento",
              descricao: "Atua quando necessário",
              icone: "pi pi-database",
            },
            {
              titulo: "Conclusão",
              descricao: "Solicitação finalizada",
              icone: "pi pi-check-circle",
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
            </li>
          ))}
        </ol>
      </section>
      <section
        className="sc-home-acesso"
        aria-labelledby="sc-home-acesso-titulo"
      >
        <div className="sc-home-acesso-titulo">
          <h2 id="sc-home-acesso-titulo">Acesso rápido</h2>
          <p>Acesse as principais funcionalidades do SICONFORM.</p>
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
      <div className="sc-home-operacao">
        <SecaoInicio
          titulo="Minhas pendências"
          descricao="Solicitações que aguardam alguma ação da sua área."
          icone="pi pi-inbox"
          acao={
            <Link className="sc-home-link-acao" to={pendenciasUrl}>
              Ver todas
              <i className="pi pi-angle-right" aria-hidden="true" />
            </Link>
          }
        >
          {home.minhasPendencias.length ? (
            <table className="sc-home-tabela" aria-label="Minhas pendências">
              <thead>
                <tr>
                  <th>Protocolo / Assunto</th>
                  <th>Situação</th>
                  <th>Prioridade</th>
                  <th>Última movimentação</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {home.minhasPendencias.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Protocolo / Assunto">
                      <button
                        className="sc-link"
                        onClick={() => abrir(item, true)}
                      >
                        {item.protocolo}
                      </button>
                      <span>{item.assunto}</span>
                    </td>
                    <td data-label="Situação">
                      <TagSituacao chamado={item} />
                    </td>
                    <td data-label="Prioridade">
                      <TagPrioridade chamado={item} />
                    </td>
                    <td data-label="Última movimentação">
                      <time dateTime={item.atualizadoEm}>
                        {dataMovimentacao(item.atualizadoEm, agora)}
                      </time>
                    </td>
                    <td data-label="Ação">
                      <BotaoSeplag
                        icon="pi pi-eye"
                        tooltip="Visualizar solicitação"
                        aria-label={`Visualizar ${item.protocolo}`}
                        onClick={() => abrir(item, true)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="sc-home-vazio">
              <i className="pi pi-check-circle" aria-hidden="true" />
              Você não possui solicitações pendentes no momento.
            </p>
          )}
        </SecaoInicio>
        <SecaoInicio
          titulo="Avisos do SICONFORM"
          descricao="Comunicados, regras e atualizações importantes."
          icone="pi pi-megaphone"
        >
          {ultimosAvisos.length ? (
            <ul className="sc-home-avisos">
              {ultimosAvisos.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`sc-home-aviso sc-home-aviso--${item.tipo}`}
                    onClick={() => setAvisoId(item.id)}
                  >
                    <i
                      className={tiposAvisos[item.tipo].icone}
                      aria-hidden="true"
                    />
                    <span>
                      <small>{tiposAvisos[item.tipo].nome}</small>
                      <strong>{item.titulo}</strong>
                      <time dateTime={item.data}>{dataAviso(item.data)}</time>
                    </span>
                    <i className="pi pi-angle-right" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sc-home-vazio">Nenhum aviso disponível no momento.</p>
          )}
        </SecaoInicio>
      </div>
      <FluxoCompletoSiconform
        visible={fluxoAberto}
        fechar={() => setFluxoAberto(false)}
      />
      <ModalMensagemSeplag
        visible={Boolean(aviso)}
        fechar={() => setAvisoId(undefined)}
        tipo={aviso?.tipo ?? "informativo"}
        titulo={aviso?.titulo ?? "Comunicado"}
        data={aviso ? dataAviso(aviso.data) : undefined}
      >
        <p>{aviso?.texto}</p>
      </ModalMensagemSeplag>
    </div>
  );
}
