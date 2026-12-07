import { useMemo } from "react";
import { Link } from "react-router-dom";
import { BotaoSeplag } from "@componentes/Botao";
import {
  dadosGerenciais,
  dataMovimentacao,
  percentual,
  semMovimentacao,
  type GrupoGerencial,
} from "./dashboardModel";
import {
  AREAS,
  PRIORIDADES,
  SITUACOES,
  encerrado,
  type Area,
  type Acao,
  type Chamado,
} from "./model";

const listagem = "/prototipos/siconform/chamados";
const destino = (filtros: Record<string, string>) =>
  `${listagem}?${new URLSearchParams(filtros)}`;
const quantidadeTexto = (n: number) =>
  `${n} ${n === 1 ? "solicitação" : "solicitações"}`;

function TituloPainel({
  titulo,
  descricao,
  icone,
}: {
  titulo: string;
  descricao: string;
  icone: string;
}) {
  return (
    <header className="sc-dash-titulo">
      <i className={icone} aria-hidden="true" />
      <div>
        <h2>{titulo}</h2>
        {descricao && <p>{descricao}</p>}
      </div>
    </header>
  );
}

function Distribuicao({
  titulo,
  descricao,
  coluna,
  grupos,
  total,
  icone,
  destinoGrupo,
}: {
  titulo: string;
  descricao: string;
  coluna: string;
  grupos: GrupoGerencial[];
  total: number;
  icone: string;
  destinoGrupo: (nome: string) => string;
}) {
  return (
    <section className="sc-dash-bloco" aria-label={titulo}>
      <TituloPainel titulo={titulo} descricao={descricao} icone={icone} />
      {grupos.length ? (
        <div className="sc-dash-distribuicao-scroll">
          <table className="sc-dash-distribuicao" aria-label={titulo}>
            <colgroup>
              <col style={{ width: "34%" }} />
              <col style={{ width: "36%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "18%" }} />
            </colgroup>
            <thead className="sc-dash-sr">
              <tr>
                <th scope="col">{coluna}</th>
                <th scope="col">Distribuição</th>
                <th scope="col">Quantidade</th>
                <th scope="col">Percentual</th>
              </tr>
            </thead>
            <tbody>
              {grupos.map((grupo) => (
                <tr key={grupo.nome}>
                  <th scope="row">
                    <Link to={destinoGrupo(grupo.nome)}>{grupo.nome}</Link>
                  </th>
                  <td>
                    <div className="sc-barra" aria-hidden="true">
                      <span
                        style={{
                          width: percentual(grupo.quantidade, total).replace(
                            ",",
                            ".",
                          ),
                        }}
                      />
                    </div>
                  </td>
                  <td>
                    <strong>{grupo.quantidade}</strong>
                  </td>
                  <td>{percentual(grupo.quantidade, total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="sc-dash-vazio">Nenhuma solicitação para exibir.</p>
      )}
    </section>
  );
}

export function PainelGerencial({
  chamados,
  area,
  abrir,
  historico,
  novo,
  podeGravar,
}: {
  chamados: Chamado[];
  area: Area;
  abrir: (
    chamado: Chamado,
    consulta?: boolean,
    acaoInicial?: Acao | "",
  ) => void;
  historico: (chamado: Chamado) => void;
  novo: () => void;
  podeGravar: boolean;
}) {
  const atualizadoEm = useMemo(() => new Date(), [chamados]);
  const gerencial = dadosGerenciais(chamados);
  const andamento = chamados.filter((item) => !encerrado(item));
  const concluidas = chamados.filter(
    (item) => item.situacao === "Concluido",
  ).length;
  const altas = andamento.filter((item) => item.prioridade === "Alta").length;
  const parados = chamados.filter((item) =>
    semMovimentacao(item, atualizadoEm.getTime()),
  ).length;
  const aguardando = andamento.filter(
    (item) => item.situacao === "Aguardando Setorial",
  ).length;
  const pendentesPrioridade = andamento.filter(
    (item) => !item.prioridade,
  ).length;
  const recentes = [...chamados]
    .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
    .slice(0, 5);
  const cards = [
    {
      titulo: "Total de solicitações",
      valor: chamados.length,
      texto: "Todos os registros",
      icone: "pi pi-comments",
      cor: "azul",
      to: listagem,
    },
    {
      titulo: "Em andamento",
      valor: andamento.length,
      texto: `${percentual(andamento.length, chamados.length)} do total`,
      icone: "pi pi-clock",
      cor: "azul",
      to: destino({ andamento: "1" }),
    },
    {
      titulo: "Pendentes na minha área",
      valor: andamento.filter((item) => item.responsavel === area).length,
      texto: area,
      icone: "pi pi-inbox",
      cor: "azul",
      to: destino({ responsavel: area, andamento: "1" }),
    },
    {
      titulo: "Concluídas",
      valor: concluidas,
      texto: `${percentual(concluidas, chamados.length)} do total`,
      icone: "pi pi-check-circle",
      cor: "verde",
      to: destino({ situacao: "Concluido" }),
    },
    {
      titulo: "Prioridade alta",
      valor: altas,
      texto: "Requerem atenção",
      icone: "pi pi-exclamation-triangle",
      cor: "vermelho",
      to: destino({ prioridade: "Alta", andamento: "1" }),
    },
  ];
  const estilosEtapas = [
    { cor: "abertas", icone: "pi pi-file" },
    { cor: "analise", icone: "pi pi-search" },
    { cor: "aguardando", icone: "pi pi-hourglass" },
    { cor: "folha", icone: "pi pi-folder" },
    { cor: "folha", icone: "pi pi-cog" },
    { cor: "corrigido", icone: "pi pi-verified" },
    { cor: "concluidas", icone: "pi pi-check-circle" },
    { cor: "cancelado", icone: "pi pi-times-circle" },
  ];
  const etapas = SITUACOES.map((situacao, indice) => ({
    titulo: situacao,
    valor: chamados.filter((item) => item.situacao === situacao).length,
    ...estilosEtapas[indice],
    to: destino({ situacao }),
  }));
  const alertas = [
    {
      texto: `${quantidadeTexto(altas)} de prioridade alta`,
      cor: "vermelho",
      to: destino({ prioridade: "Alta", andamento: "1" }),
    },
    {
      texto: `${quantidadeTexto(parados)} há mais de 5 dias sem movimentação`,
      cor: "laranja",
      to: destino({ parados: "1", andamento: "1" }),
    },
    {
      texto: `${quantidadeTexto(aguardando)} aguardando retorno da Setorial`,
      cor: "laranja",
      to: destino({ situacao: "Aguardando Setorial" }),
    },
  ];
  return (
    <div className="sc-painel-gerencial sc-dashboard">
      <div className="sc-dash-cabecalho">
        <div>
          <h2>Painel Gerencial</h2>
          <p>
            Acompanhe a demanda, o andamento e os principais indicadores das
            solicitações.
          </p>
        </div>
        <div className="sc-dash-atalhos">
          <span className="sc-dash-atualizacao">
            <i className="pi pi-calendar" aria-hidden="true" />
            Última atualização:{" "}
            <time dateTime={atualizadoEm.toISOString()}>
              {new Intl.DateTimeFormat("pt-BR", {
                dateStyle: "short",
                timeStyle: "short",
                timeZone: "America/Cuiaba",
              }).format(atualizadoEm)}
            </time>
          </span>
          <Link className="sc-link-botao" to={listagem}>
            <i className="pi pi-list" aria-hidden="true" />
            Ver solicitações
          </Link>
          {(area === "Setorial" || area === "Conformidade") && (
            <BotaoSeplag
              label="Nova solicitação"
              icon="pi pi-plus"
              onClick={novo}
              disabled={!podeGravar}
            />
          )}
        </div>
      </div>
      <div className="sc-dash-kpis">
        {cards.map((card) => (
          <Link
            to={card.to}
            key={card.titulo}
            className={`sc-dash-kpi sc-dash-kpi--${card.cor}`}
          >
            <i className={card.icone} aria-hidden="true" />
            <div>
              <span>{card.titulo}</span>
              <strong>{card.valor}</strong>
              <small>{card.texto}</small>
            </div>
          </Link>
        ))}
      </div>
      <div className="sc-dash-linha sc-dash-linha--fluxo">
        <section className="sc-dash-bloco" aria-label="Fluxo das solicitações">
          <TituloPainel
            titulo="Fluxo das solicitações"
            descricao="Quantidade de solicitações por etapa do fluxo."
            icone="pi pi-clone"
          />
          <ol className="sc-dash-etapas">
            {etapas.map((etapa) => (
              <li key={etapa.titulo}>
                <Link
                  to={etapa.to}
                  aria-label={`${etapa.titulo} ${etapa.valor}`}
                  className={`sc-dash-etapa sc-dash-etapa--${etapa.cor}`}
                >
                  <span>
                    <i className={etapa.icone} aria-hidden="true" />
                    {etapa.titulo}
                  </span>
                  <strong>{etapa.valor}</strong>
                </Link>
              </li>
            ))}
          </ol>
        </section>
        <section
          className="sc-dash-bloco sc-dash-alertas"
          aria-label="Atenção necessária"
        >
          <TituloPainel
            titulo="Atenção necessária"
            descricao=""
            icone="pi pi-exclamation-triangle"
          />
          <div className="sc-dash-lista-alertas">
            {alertas.map((alerta) => (
              <Link key={alerta.texto} to={alerta.to}>
                <span
                  className={`sc-dash-ponto sc-dash-ponto--${alerta.cor}`}
                  aria-hidden="true"
                />
                <span>{alerta.texto}</span>
                <i className="pi pi-angle-right" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </div>
      <div className="sc-dash-linha">
        <section className="sc-dash-bloco" aria-label="Pendências por área">
          <TituloPainel
            titulo="Pendências por área"
            descricao="Solicitações em andamento por área responsável."
            icone="pi pi-users"
          />
          <table
            className="sc-dash-pendencias"
            aria-label="Pendências por área"
          >
            <colgroup>
              <col style={{ width: "42%" }} />
              <col style={{ width: "32%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "14%" }} />
            </colgroup>
            <thead className="sc-dash-sr">
              <tr>
                <th>Área</th>
                <th>Distribuição</th>
                <th>Quantidade</th>
                <th>Percentual</th>
              </tr>
            </thead>
            <tbody>
              {AREAS.map((a) => {
                const total = andamento.filter(
                  (item) => item.responsavel === a,
                ).length;
                return (
                  <tr key={a}>
                    <th scope="row">
                      <Link to={destino({ responsavel: a, andamento: "1" })}>
                        {a}
                      </Link>
                      {area === a && <small>Sua área</small>}
                    </th>
                    <td>
                      <div className="sc-barra" aria-hidden="true">
                        <span
                          style={{
                            width: percentual(total, andamento.length).replace(
                              ",",
                              ".",
                            ),
                          }}
                        />
                      </div>
                    </td>
                    <td>
                      <strong>{total}</strong>
                    </td>
                    <td>{percentual(total, andamento.length)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section
          className="sc-dash-bloco"
          aria-label="Prioridades em andamento"
        >
          <TituloPainel
            titulo="Prioridades em andamento"
            descricao="Distribuição das solicitações em andamento por prioridade."
            icone="pi pi-flag"
          />
          <div className="sc-dash-prioridades">
            {PRIORIDADES.map((p, indice) => {
              const total = andamento.filter(
                (item) => item.prioridade === p,
              ).length;
              return (
                <Link
                  key={p}
                  to={destino({ prioridade: p, andamento: "1" })}
                  className={`sc-dash-prioridade sc-dash-prioridade--${indice}`}
                >
                  <span>
                    <i
                      className={
                        [
                          "pi pi-exclamation-triangle",
                          "pi pi-flag",
                          "pi pi-check",
                        ][indice]
                      }
                      aria-hidden="true"
                    />
                    {p}
                  </span>
                  <strong>{total}</strong>
                  <small>
                    {!total
                      ? "Sem registros"
                      : p === "Alta"
                        ? "Requerem atenção"
                        : "Em acompanhamento"}
                  </small>
                </Link>
              );
            })}
          </div>
          {pendentesPrioridade > 0 && (
            <Link
              className="sc-dash-pendente-prioridade"
              to={destino({ prioridade: "pendente", andamento: "1" })}
            >
              Prioridade a definir: <strong>{pendentesPrioridade}</strong>
            </Link>
          )}
        </section>
      </div>
      <div className="sc-dash-distribuicoes">
        <Distribuicao
          titulo="Solicitações por competência"
          descricao="Quantidade por competência, da mais recente para a mais antiga."
          coluna="Competência"
          grupos={gerencial.competencias}
          total={chamados.length}
          icone="pi pi-calendar"
          destinoGrupo={(nome) => destino({ competencia: nome })}
        />
        <Distribuicao
          titulo="Solicitações por abrangência"
          descricao="Distribuição por CPF, Grupo de Eleitos ou Toda a Folha."
          coluna="Abrangência"
          grupos={gerencial.abrangencias}
          total={chamados.length}
          icone="pi pi-users"
          destinoGrupo={(nome) =>
            destino({
              abrangencia: nome === "Toda Folha" ? "Toda a folha" : nome,
            })
          }
        />
        <Distribuicao
          titulo="Solicitações da Setorial por órgão"
          descricao="Quantidade de solicitações abertas por cada órgão."
          coluna="Órgão"
          grupos={gerencial.orgaos}
          total={gerencial.setorial}
          icone="pi pi-building"
          destinoGrupo={(nome) => destino({ orgao: nome, origem: "Setorial" })}
        />
      </div>
      <div
        className="sc-dash-origem"
        role="region"
        aria-label="Origem das solicitações"
      >
        <strong>Origem</strong>
        <Link to={destino({ origem: "Setorial" })}>
          Setorial: <strong>{gerencial.setorial}</strong> ·{" "}
          {percentual(gerencial.setorial, chamados.length)}
        </Link>
        <Link to={destino({ origem: "Conformidade" })}>
          Conformidade: <strong>{gerencial.conformidade}</strong> ·{" "}
          {percentual(gerencial.conformidade, chamados.length)}
        </Link>
        {gerencial.outrasOrigens > 0 && (
          <span>
            Outras origens ou não informada: {gerencial.outrasOrigens}
          </span>
        )}
      </div>
      <section
        className="sc-dash-bloco sc-dash-recentes"
        aria-label="Últimas movimentações"
      >
        <div className="sc-dash-recentes-topo">
          <TituloPainel
            titulo="Últimas movimentações"
            descricao="Solicitações com as atualizações mais recentes."
            icone="pi pi-clock"
          />
          <Link to={listagem}>Ver todos</Link>
        </div>
        {recentes.length ? (
          <div className="sc-dash-recentes-wrap">
            <table
              className="sc-dash-tabela"
              aria-label="Últimas movimentações"
            >
              <thead>
                <tr>
                  <th>Protocolo / Assunto</th>
                  <th>Situação</th>
                  <th>Área responsável</th>
                  <th>Última movimentação</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {recentes.map((item) => (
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
                      <span
                        className={`sc-tag sc-tag--${item.situacao === "Concluido" ? "sucesso" : item.situacao === "Cancelado" ? "perigo" : item.situacao === "Aguardando Setorial" ? "alerta" : "azul"}`}
                      >
                        {item.situacao}
                      </span>
                    </td>
                    <td data-label="Área responsável">{item.responsavel}</td>
                    <td data-label="Última movimentação">
                      <time dateTime={item.atualizadoEm}>
                        <i className="pi pi-calendar" aria-hidden="true" />
                        {dataMovimentacao(item.atualizadoEm, atualizadoEm)}
                      </time>
                    </td>
                    <td data-label="Ação">
                      <div className="sc-dash-acoes">
                        <BotaoSeplag
                          icon="pi pi-eye"
                          tooltip="Visualizar solicitação"
                          aria-label={`Visualizar ${item.protocolo}`}
                          onClick={() => abrir(item, true)}
                        />
                        <BotaoSeplag
                          icon="pi pi-history"
                          style={{ backgroundColor: "#64748b", color: "#fff" }}
                          tooltip="Histórico"
                          aria-label={`Histórico ${item.protocolo}`}
                          onClick={() => historico(item)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="sc-dash-vazio">
            Nenhuma solicitação registrada. As movimentações aparecerão após a
            abertura.
          </p>
        )}
      </section>
    </div>
  );
}
