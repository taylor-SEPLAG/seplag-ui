import {
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import { BotaoSeplag } from "@componentes/Botao";
import {
  percentual,
  dataMovimentacao,
  type GrupoGerencial,
} from "./dashboardModel";
import {
  dadosAnaliticos,
  janelaDoPeriodo,
  type PeriodoGerencial,
  type PontoEvolucao,
  type TipoPeriodo,
} from "./analyticsModel";
import { diaCuiaba, formatarDuracao } from "./solicitacaoMetrics";
import { type Area, type Acao, type Chamado } from "./model";
import "./painelAnalitico.css";

const lista = "/prototipos/siconform/chamados";
const nomesSituacao: Record<string, string> = {
  "Em Analise": "Em Análise",
  "Encaminhado a Folha": "Encaminhado à Folha",
  Concluido: "Concluído",
};
const nomeSituacao = (nome: string) => nomesSituacao[nome] ?? nome;
const quantidade = (n: number) =>
  `${n} ${n === 1 ? "solicitação" : "solicitações"}`;
const dataCurta = (dia: string) =>
  dia ? dia.split("-").reverse().join("/") : "";
const corSituacao = (nome: string) =>
  nome === "Concluido"
    ? "verde"
    : nome === "Cancelado"
      ? "vermelho"
      : nome === "Aguardando Setorial"
        ? "ambar"
        : "azul";
function Bloco({
  titulo,
  descricao,
  icone,
  children,
  acao,
  classe = "",
}: {
  titulo: string;
  descricao?: string;
  icone: string;
  children: ReactNode;
  acao?: ReactNode;
  classe?: string;
}) {
  return (
    <section className={`sc-pa-bloco ${classe}`} aria-label={titulo}>
      <header>
        <div className="sc-pa-titulo">
          <i className={icone} aria-hidden="true" />
          <div>
            <h2>{titulo}</h2>
            {descricao && <p>{descricao}</p>}
          </div>
        </div>
        {acao}
      </header>
      {children}
    </section>
  );
}
function Barras({
  grupos,
  total,
  nome,
  link,
  rotulo = (nome: string) => nome,
  cor,
}: {
  grupos: GrupoGerencial[];
  total: number;
  nome: string;
  link: (nome: string) => string;
  rotulo?: (nome: string) => string;
  cor?: (nome: string) => string;
}) {
  return grupos.length ? (
    <table className="sc-pa-barras" aria-label={nome}>
      <thead className="sc-pa-sr">
        <tr>
          <th>Categoria</th>
          <th>Distribuição</th>
          <th>Quantidade</th>
          <th>Percentual</th>
        </tr>
      </thead>
      <tbody>
        {grupos.map((grupo) => (
          <tr key={grupo.nome}>
            <th scope="row">
              <Link
                to={link(grupo.nome)}
                aria-label={`${rotulo(grupo.nome)} ${grupo.quantidade}`}
              >
                {rotulo(grupo.nome)}
              </Link>
            </th>
            <td>
              <span
                className={`sc-pa-barra sc-pa-barra--${cor?.(grupo.nome) ?? "azul"}`}
                aria-hidden="true"
              >
                <span
                  style={{
                    width: `${total ? (grupo.quantidade / total) * 100 : 0}%`,
                  }}
                />
              </span>
            </td>
            <td>
              <strong>{grupo.quantidade}</strong>
            </td>
            <td>{percentual(grupo.quantidade, total)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  ) : (
    <p className="sc-pa-vazio">Nenhuma solicitação para exibir.</p>
  );
}
function GraficoEvolucao({
  pontos,
  link,
}: {
  pontos: PontoEvolucao[];
  link: (ponto: PontoEvolucao, encerradas: boolean) => string;
}) {
  const [ativo, setAtivo] = useState<string>();
  const escolhido = pontos.find((item) => item.chave === ativo);
  const maximo = Math.max(
    4,
    Math.ceil(
      Math.max(
        ...pontos.map((item) => Math.max(item.abertas, item.encerradas)),
        0,
      ) / 4,
    ) * 4,
  );
  const x = (indice: number) =>
    46 + (pontos.length > 1 ? (indice / (pontos.length - 1)) * 606 : 303);
  const y = (valor: number) => 190 - (valor / maximo) * 150;
  return (
    <div className="sc-pa-evolucao">
      <div className="sc-pa-legenda">
        <span>
          <i className="sc-pa-amostra sc-pa-amostra--azul" /> Abertas
        </span>
        <span>
          <i className="sc-pa-amostra sc-pa-amostra--verde" /> Encerradas
        </span>
      </div>
      <div className="sc-pa-leitura-grafico" aria-live="polite">
        {escolhido
          ? `${escolhido.rotulo}: ${escolhido.abertas} abertas · ${escolhido.encerradas} encerradas`
          : "Passe sobre os pontos para consultar. Clique para abrir os registros."}
      </div>
      <svg
        viewBox="0 0 700 230"
        role="group"
        aria-label="Gráfico de linhas de solicitações abertas e encerradas"
      >
        {[0, 1, 2, 3, 4].map((indice) => (
          <g key={indice}>
            <line
              x1="46"
              x2="652"
              y1={y((maximo * indice) / 4)}
              y2={y((maximo * indice) / 4)}
              className="sc-pa-grade"
            />
            <text x="36" y={y((maximo * indice) / 4) + 4} textAnchor="end">
              {(maximo * indice) / 4}
            </text>
          </g>
        ))}
        {(["abertas", "encerradas"] as const).map((serie) => (
          <g key={serie} className={`sc-pa-serie sc-pa-serie--${serie}`}>
            <polyline
              points={pontos
                .map((ponto, indice) => `${x(indice)},${y(ponto[serie])}`)
                .join(" ")}
              fill="none"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {pontos.map((ponto, indice) => (
              <Link
                key={ponto.chave}
                to={link(ponto, serie === "encerradas")}
                aria-label={`${ponto.rotulo}: ${ponto[serie]} ${serie}`}
                onMouseEnter={() => setAtivo(ponto.chave)}
                onFocus={() => setAtivo(ponto.chave)}
              >
                <circle cx={x(indice)} cy={y(ponto[serie])} r="6">
                  <title>{`${ponto.rotulo}: ${ponto[serie]} ${serie}`}</title>
                </circle>
              </Link>
            ))}
          </g>
        ))}
        {pontos.map(
          (ponto, indice) =>
            (indice % Math.max(1, Math.ceil(pontos.length / 6)) === 0 ||
              indice === pontos.length - 1) && (
              <text key={ponto.chave} x={x(indice)} y="218" textAnchor="middle">
                {ponto.rotulo}
              </text>
            ),
        )}
      </svg>
      <details className="sc-pa-dados-grafico">
        <summary>Ver dados do gráfico</summary>
        <table>
          <thead>
            <tr>
              <th>Intervalo</th>
              <th>Abertas</th>
              <th>Encerradas</th>
            </tr>
          </thead>
          <tbody>
            {pontos.map((ponto) => (
              <tr key={ponto.chave}>
                <th>
                  {dataCurta(ponto.inicio)} a {dataCurta(ponto.fim)}
                </th>
                <td>
                  <Link to={link(ponto, false)}>{ponto.abertas}</Link>
                </td>
                <td>
                  <Link to={link(ponto, true)}>{ponto.encerradas}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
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
  const agora = useMemo(() => Date.now(), [chamados]);
  const competencias = [...new Set(chamados.map((item) => item.competencia))]
    .filter((item) => /^(0[1-9]|1[0-2])\/\d{4}$/.test(item))
    .sort((a, b) =>
      (b.slice(3) + b.slice(0, 2)).localeCompare(a.slice(3) + a.slice(0, 2)),
    );
  const hoje = diaCuiaba(agora);
  const [periodo, setPeriodo] = useState<PeriodoGerencial>(() => {
    const padrao: PeriodoGerencial = {
      tipo: "30",
      competencia: competencias[0] ?? `${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`,
      inicio: hoje,
      fim: hoje,
    };
    try {
      const salvo = JSON.parse(
        sessionStorage.getItem("sigep.siconform.periodo-gerencial") ?? "null",
      );
      if (
        salvo &&
        ["7", "30", "90", "competencia", "personalizado"].includes(
          salvo.tipo,
        ) &&
        typeof salvo.competencia === "string" &&
        typeof salvo.inicio === "string" &&
        typeof salvo.fim === "string" &&
        janelaDoPeriodo(salvo, agora).valida
      )
        return salvo;
    } catch {
      /* O período padrão continua disponível sem armazenamento. */
    }
    return padrao;
  });
  const [rascunho, setRascunho] = useState(periodo);
  const [atualizando, iniciarAtualizacao] = useTransition();
  const aplicarPeriodo = (proximo: PeriodoGerencial) =>
    iniciarAtualizacao(() => setPeriodo(proximo));
  useEffect(() => {
    try {
      sessionStorage.setItem(
        "sigep.siconform.periodo-gerencial",
        JSON.stringify(periodo),
      );
    } catch {
      /* A consulta continua disponível sem armazenamento. */
    }
  }, [periodo]);
  const janelaRascunho = janelaDoPeriodo(rascunho, agora);
  const exigeAplicar = ["competencia", "personalizado"].includes(rascunho.tipo);
  const rascunhoValido =
    janelaRascunho.valida &&
    (rascunho.tipo !== "personalizado" || rascunho.fim <= hoje);
  const pendente = JSON.stringify(rascunho) !== JSON.stringify(periodo);
  const janela = janelaDoPeriodo(periodo, agora);
  const dados = useMemo(
    () => dadosAnaliticos(chamados, janela, agora),
    [chamados, periodo, agora],
  );
  const [dimensao, setDimensao] =
    useState<keyof typeof dados.distribuicoes>("area");
  const [todosSolicitantes, setTodosSolicitantes] = useState(false);
  const destino = (filtros: Record<string, string> = {}) =>
    `${lista}?${new URLSearchParams({
      ...(janela.competencia
        ? { competencia: janela.competencia }
        : { inicio: janela.inicio, fim: janela.fim }),
      ...filtros,
    })}`;
  const resumoPeriodo =
    periodo.tipo === "competencia"
      ? `Período analisado: Competência ${periodo.competencia}`
      : janela.valida
        ? `${dataCurta(janela.inicio)} a ${dataCurta(janela.fim)}`
        : "Informe um período válido.";
  const pendentes = dados.andamento.filter(
    (item) => item.responsavel === area,
  ).length;
  const cards = [
    {
      titulo: "Total de solicitações",
      valor: dados.registros.length,
      texto: "Abertas no período",
      icone: "pi pi-comments",
      cor: "azul",
      to: destino(),
    },
    {
      titulo: "Em andamento",
      valor: dados.andamento.length,
      texto: `${percentual(dados.andamento.length, dados.registros.length)} do total`,
      icone: "pi pi-clock",
      cor: "roxo",
      to: destino({ andamento: "1" }),
    },
    {
      titulo: "Pendentes na minha área",
      valor: pendentes,
      texto: `${percentual(pendentes, dados.registros.length)} do total · ${area}`,
      icone: "pi pi-inbox",
      cor: "turquesa",
      to: destino({ responsavel: area, andamento: "1" }),
    },
    {
      titulo: "Concluídas",
      valor: dados.concluidas,
      texto: `${percentual(dados.concluidas, dados.registros.length)} do total`,
      icone: "pi pi-check-circle",
      cor: "verde",
      to: destino({ situacao: "Concluido" }),
    },
    {
      titulo: "Canceladas",
      valor: dados.canceladas,
      texto: `${percentual(dados.canceladas, dados.registros.length)} do total`,
      icone: "pi pi-times-circle",
      cor: "vermelho",
      to: destino({ situacao: "Cancelado" }),
    },
  ];
  const alertas = [
    {
      valor: dados.altas.length,
      texto: "de prioridade alta",
      icone: "pi pi-exclamation-circle",
      cor: "vermelho",
      to: destino({ prioridade: "Alta", andamento: "1" }),
    },
    {
      valor: dados.paradas.length,
      texto: "há mais de 5 dias sem movimentação",
      icone: "pi pi-clock",
      cor: "ambar",
      to: destino({ parados: "1", andamento: "1" }),
    },
    {
      valor: dados.aguardando.length,
      texto: "aguardando retorno da Setorial",
      icone: "pi pi-reply",
      cor: "ambar",
      to: destino({ situacao: "Aguardando Setorial" }),
    },
    {
      valor: dados.acimaMedia.length,
      texto: "acima do tempo médio de atendimento",
      icone: "pi pi-hourglass",
      cor: "ambar",
      to: destino({
        andamento: "1",
        acimaMedia: String(dados.tempoMedio ?? ""),
      }),
      semBase: dados.tempoMedio === undefined,
    },
  ];
  const alertasAtivos = alertas.filter((alerta) => alerta.valor > 0 && !alerta.semBase);

  const abas = [
    { id: "area", nome: "Por área" },
    { id: "competencia", nome: "Por competência" },
    { id: "abrangencia", nome: "Por abrangência" },
    { id: "orgao", nome: "Por órgão" },
    { id: "solicitante", nome: "Por solicitante" },
    { id: "prioridade", nome: "Por prioridade" },
  ] as const;
  const filtroDimensao = {
    area: "responsavel",
    competencia: "competencia",
    abrangencia: "abrangencia",
    orgao: "orgao",
    solicitante: "solicitante",
    prioridade: "prioridade",
  };
  const grupos = dados.distribuicoes[dimensao];
  const metricas = [
    {
      titulo: "Tempo médio de atendimento",
      icone: "pi pi-clock",
      valor: formatarDuracao(dados.tempoMedio),
      detalhe: `${dados.duracoesValidas} encerramentos com duração válida`,
      dica: "Da abertura ao encerramento, considerando concluídas e canceladas encerradas no período.",
    },
    {
      titulo: "Tempo médio até 1ª resposta",
      icone: "pi pi-reply",
      valor: formatarDuracao(dados.primeiraResposta),
      detalhe: `${dados.respostasValidas} solicitações com resposta`,
      dica: "Primeira atuação de outra pessoa ou área nas solicitações abertas no período. Desconsidera abertura, encaminhamento automático, edição e definição de prioridade.",
    },
    {
      titulo: "Taxa de conclusão",
      icone: "pi pi-percentage",
      valor:
        dados.taxaConclusao === undefined
          ? "—"
          : `${dados.taxaConclusao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
      detalhe: "Concluídas ÷ encerradas",
      dica: "Percentual de concluídas entre todas as solicitações encerradas no período.",
    },
    {
      titulo: "Solicitações encerradas no período",
      icone: "pi pi-check-circle",
      valor: dados.encerradas.length,
      detalhe: "Concluídas e canceladas",
      dica: "Inclui solicitações abertas antes do período e encerradas dentro dele.",
    },
  ];
  const maxTempo = Math.max(
    ...dados.temposArea.map((item) => item.tempo ?? 0),
    1,
  );
  return (
    <div className="sc-painel-analitico" aria-busy={atualizando}>
      <header className="sc-pa-cabecalho">
        <div>
          <h1>Painel Gerencial</h1>
          <p>
            Acompanhe a demanda, o desempenho e os principais indicadores das
            solicitações.
          </p>
        </div>
        <div className="sc-pa-acoes-painel">
          <Link to={destino()} className="sc-link-botao">
            <i className="pi pi-list" aria-hidden="true" /> Ver solicitações
          </Link>
          {area !== "Folha de Pagamento" && (
            <BotaoSeplag
              label="Nova solicitação"
              icon="pi pi-plus"
              onClick={novo}
              disabled={!podeGravar}
            />
          )}
        </div>
      </header>
      <div className="sc-pa-faixa-filtros">
        <div className="sc-pa-filtro-global">
          <div className="sc-pa-periodo">
            <label>
              Período analisado
              <select
                value={rascunho.tipo}
                onChange={(e) => {
                  const proximo = {
                    ...rascunho,
                    tipo: e.target.value as TipoPeriodo,
                  };
                  setRascunho(proximo);
                  if (["7", "30", "90"].includes(proximo.tipo))
                    aplicarPeriodo(proximo);
                }}
              >
                <option value="7">Últimos 7 dias</option>
                <option value="30">Últimos 30 dias</option>
                <option value="90">Últimos 90 dias</option>
                <option value="competencia">Competência</option>
                <option value="personalizado">Período personalizado</option>
              </select>
            </label>
            {rascunho.tipo === "competencia" && (
              <label>
                Competência
                <select
                  value={rascunho.competencia}
                  onChange={(e) =>
                    setRascunho({ ...rascunho, competencia: e.target.value })
                  }
                >
                  {[...new Set([rascunho.competencia, ...competencias])].map(
                    (item) => (
                      <option key={item}>{item}</option>
                    ),
                  )}
                </select>
              </label>
            )}
            {rascunho.tipo === "personalizado" && (
              <>
                <label>
                  Data inicial
                  <input
                    type="date"
                    value={rascunho.inicio}
                    max={rascunho.fim || hoje}
                    onChange={(e) =>
                      setRascunho({ ...rascunho, inicio: e.target.value })
                    }
                  />
                </label>
                <label>
                  Data final
                  <input
                    type="date"
                    value={rascunho.fim}
                    min={rascunho.inicio}
                    max={hoje}
                    onChange={(e) =>
                      setRascunho({ ...rascunho, fim: e.target.value })
                    }
                  />
                </label>
              </>
            )}
            {exigeAplicar && (
              <BotaoSeplag
                label="Aplicar"
                icon="pi pi-check"
                disabled={!rascunhoValido || atualizando}
                onClick={() => aplicarPeriodo(rascunho)}
              />
            )}
            <span className="sc-pa-periodo-aplicado" aria-live="polite">
              <i
                className={
                  atualizando ? "pi pi-spin pi-spinner" : "pi pi-calendar"
                }
                aria-hidden="true"
              />
              {atualizando ? "Atualizando indicadores…" : resumoPeriodo}
            </span>
          </div>
          {exigeAplicar && pendente && (
            <p className="sc-pa-periodo-ajuda">
              Clique em Aplicar para atualizar todos os indicadores.
            </p>
          )}
          {rascunho.tipo === "personalizado" && !rascunhoValido && (
            <p role="alert" className="sc-pa-periodo-erro">
              Informe as duas datas válidas, com início até o fim e sem datas
              futuras.
            </p>
          )}
        </div>

      </div>
      <div className="sc-pa-kpis">
        {cards.map((card) => (
          <Link
            to={card.to}
            key={card.titulo}
            className={`sc-pa-kpi sc-pa-kpi--${card.cor}`}
          >
            <i className={card.icone} aria-hidden="true" />
            <div>
              <span>{card.titulo}</span>
              <strong>{card.valor}</strong>
              <small>
                {periodo.tipo === "competencia" &&
                card.titulo === "Total de solicitações"
                  ? "Registros da competência"
                  : card.texto}
              </small>
            </div>
          </Link>
        ))}
      </div>
      <div className="sc-pa-linha-dupla">
        <Bloco
          titulo="Atenção necessária"
          descricao={alertasAtivos.length ? `${alertasAtivos.length} ${alertasAtivos.length === 1 ? "situação exige acompanhamento." : "situações exigem acompanhamento."}` : undefined}
          icone="pi pi-exclamation-triangle"
          classe={`sc-pa-atencao ${alertasAtivos.length ? "sc-pa-atencao--ativa" : "sc-pa-atencao--vazia"}`}
        >
          {alertasAtivos.length ? <details className="sc-pa-atencao-details">
            <summary><strong>{alertasAtivos.length} {alertasAtivos.length === 1 ? "situação exige acompanhamento" : "situações exigem acompanhamento"}</strong><span className="sc-pa-atencao-acao"><span className="sc-pa-ver">Ver detalhes</span><span className="sc-pa-ocultar">Recolher detalhes</span> <i className="pi pi-chevron-down" aria-hidden="true" /></span></summary>
          <ul className="sc-pa-alertas">
            {alertasAtivos.map((alerta) => (
              <li key={alerta.texto}>
                {alerta.semBase ? (
                  <span className="sc-pa-alerta-indisponivel">
                    <i className={alerta.icone} aria-hidden="true" /> Sem
                    amostra de encerramentos para comparar tempos.
                  </span>
                ) : (
                  <Link to={alerta.to}>
                    <i
                      className={`${alerta.icone} sc-pa-cor--${alerta.cor}`}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{quantidade(alerta.valor)}</strong> {alerta.texto}
                    </span>
                    <i className="pi pi-angle-right" aria-hidden="true" />
                  </Link>
                )}
              </li>
            ))}
          </ul></details> : <div><p>Nenhuma situação exige acompanhamento no período analisado.</p></div>}
        </Bloco>
        <Bloco
          titulo="Indicadores de desempenho"
          descricao="Tempos calculados com as movimentações registradas."
          icone="pi pi-chart-bar"
        >
          <div className="sc-pa-metricas">
            {metricas.map((metrica, indice) => (
              <div key={metrica.titulo} title={metrica.dica}>
                <div className="sc-pa-metrica-icone" aria-hidden="true">
                  <i className={metrica.icone} />
                </div>
                <span>{metrica.titulo}</span>
                {indice === 3 ? (
                  <Link to={destino({ encerradas: "1" })}>
                    <strong>{metrica.valor}</strong>
                  </Link>
                ) : (
                  <strong>{metrica.valor}</strong>
                )}
                <small>{metrica.detalhe}</small>
              </div>
            ))}
          </div>
          <details className="sc-pa-metodologia">
            <summary>Como os indicadores são calculados</summary>
            <p>
              Os KPIs, situações e distribuições consideram solicitações abertas
              no período e sua situação atual. A competência considera todos os
              registros daquela competência. Encerramentos e tempo médio de
              atendimento usam a data de conclusão ou cancelamento, inclusive
              para solicitações abertas antes do período. A primeira resposta
              considera as solicitações abertas no recorte que já receberam
              atuação de outra pessoa ou área. Sem amostra válida, o indicador
              exibe “—”.
            </p>
            <p>
              O tempo por área soma as permanências de cada solicitação,
              incluindo retornos e atendimento em aberto, até o fim do período
              ou o momento atual. A média considera somente solicitações que
              permaneceram na área. Estes indicadores representam tempo corrido,
              sem um prazo de SLA configurado.
            </p>
          </details>
        </Bloco>
      </div>
      <div className="sc-pa-linha-analises">
        <Bloco
          titulo="Evolução das solicitações"
          descricao="Aberturas e encerramentos nas datas correspondentes."
          icone="pi pi-chart-line"
        >
          {dados.registros.length || dados.encerradas.length ? (
            <GraficoEvolucao
              pontos={dados.pontos}
              link={(ponto, fechadas) =>
                destino({
                  inicio: ponto.inicio,
                  fim: ponto.fim,
                  ...(fechadas ? { encerradas: "1" } : {}),
                })
              }
            />
          ) : (
            <p className="sc-pa-vazio">
              Nenhuma movimentação para exibir no período.
            </p>
          )}
          <div className="sc-pa-insights">
            <div>
              <span>Pico de abertura</span>
              <strong>
                {dados.pico
                  ? `${dados.pico.rotulo} · ${quantidade(dados.pico.abertas)}`
                  : "Sem aberturas"}
              </strong>
            </div>
            <div>
              <span>Variação em relação ao período anterior</span>
              <strong>
                {dados.variacao === undefined
                  ? dados.registros.length
                    ? "Sem base comparável"
                    : "Sem aberturas"
                  : `${dados.variacao > 0 ? "+" : ""}${dados.variacao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
              </strong>
            </div>
          </div>
        </Bloco>
        <Bloco
          titulo="Situação atual das solicitações"
          descricao="Quantidade e percentual do total selecionado."
          icone="pi pi-list"
        >
          <Barras
            nome="Situação atual das solicitações"
            grupos={dados.situacoes}
            total={dados.registros.length}
            link={(nome) => destino({ situacao: nome })}
            rotulo={nomeSituacao}
            cor={corSituacao}
          />
        </Bloco>
        <Bloco
          titulo="Tempo médio por área"
          descricao="Permanência acumulada por solicitação, incluindo retornos."
          icone="pi pi-stopwatch"
        >
          <ul className="sc-pa-tempos">
            {dados.temposArea.map((item) => (
              <li key={item.nome}>
                <div>
                  <span>{item.nome}</span>
                  <strong>{formatarDuracao(item.tempo)}</strong>
                </div>
                <span className="sc-pa-barra" aria-hidden="true">
                  <span
                    style={{
                      width: `${((item.tempo ?? 0) / maxTempo) * 100}%`,
                    }}
                  />
                </span>
                <small>
                  {item.amostras} solicitações com permanência registrada
                </small>
              </li>
            ))}
          </ul>
          <p className="sc-pa-gargalo">
            {dados.maiorTempo ? (
              <>
                Maior tempo médio:{" "}
                <strong>
                  {dados.maiorTempo.nome} ·{" "}
                  {formatarDuracao(dados.maiorTempo.tempo)}
                </strong>
                .
              </>
            ) : (
              "Sem permanências registradas no recorte selecionado."
            )}
          </p>
        </Bloco>
      </div>
      <Bloco
        titulo="Distribuição das solicitações"
        descricao="Selecione uma dimensão para analisar os registros do período."
        icone="pi pi-sliders-h"
      >
        <div
          className="sc-pa-abas"
          role="tablist"
          aria-label="Dimensão da distribuição"
          onKeyDown={(evento) => {
            if (
              !["ArrowLeft", "ArrowRight", "Home", "End"].includes(evento.key)
            )
              return;
            evento.preventDefault();
            const indice = abas.findIndex((item) => item.id === dimensao);
            const proximo =
              evento.key === "Home"
                ? 0
                : evento.key === "End"
                  ? abas.length - 1
                  : (indice +
                      (evento.key === "ArrowRight" ? 1 : -1) +
                      abas.length) %
                    abas.length;
            setDimensao(abas[proximo].id);
            document.getElementById(`sc-pa-aba-${abas[proximo].id}`)?.focus();
          }}
        >
          {abas.map((aba) => (
            <button
              key={aba.id}
              id={`sc-pa-aba-${aba.id}`}
              type="button"
              role="tab"
              aria-selected={dimensao === aba.id}
              aria-controls="sc-pa-distribuicao-painel"
              tabIndex={dimensao === aba.id ? 0 : -1}
              onClick={() => {
                setDimensao(aba.id);
                setTodosSolicitantes(false);
              }}
            >
              {aba.nome}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="sc-pa-distribuicao-painel"
          aria-labelledby={`sc-pa-aba-${dimensao}`}
        >
          <p className="sc-pa-dimensao-ajuda">
            {dimensao === "area"
              ? "Área responsável atual, considerando solicitações em qualquer situação."
              : dimensao === "solicitante"
                ? todosSolicitantes
                  ? "Todos os solicitantes do período."
                  : "Top 10 solicitantes com mais aberturas no período."
                : dimensao === "competencia"
                  ? "Da competência mais recente para a mais antiga."
                  : "Quantidade e participação de cada categoria no total."}
          </p>
          <Barras
            nome={`Distribuição ${abas.find((aba) => aba.id === dimensao)!.nome.toLocaleLowerCase("pt-BR")}`}
            grupos={
              dimensao === "solicitante" && !todosSolicitantes
                ? grupos.slice(0, 10)
                : grupos
            }
            total={dados.registros.length}
            link={(nome) =>
              destino({
                [filtroDimensao[dimensao]]:
                  dimensao === "prioridade" && nome === "A definir"
                    ? "pendente"
                    : nome,
              })
            }
            cor={
              dimensao === "prioridade"
                ? (nome) =>
                    nome === "Alta"
                      ? "vermelho"
                      : nome === "Média"
                        ? "ambar"
                        : nome === "Baixa"
                          ? "verde"
                          : "azul"
                : undefined
            }
          />
          {dimensao === "solicitante" && grupos.length > 10 && (
            <button
              type="button"
              className="sc-pa-ver-todos"
              onClick={() => setTodosSolicitantes(!todosSolicitantes)}
            >
              {todosSolicitantes ? "Mostrar Top 10" : "Ver todos"}
            </button>
          )}
        </div>
      </Bloco>
      <Bloco
        titulo="Últimas movimentações"
        descricao="Solicitações com as atualizações mais recentes."
        icone="pi pi-history"
        acao={
          <Link to={destino()}>
            Ver todas <i className="pi pi-angle-right" aria-hidden="true" />
          </Link>
        }
      >
        {dados.recentes.length ? (
          <div className="sc-pa-tabela-wrap">
            <table className="sc-pa-tabela" aria-label="Últimas movimentações">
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
                {dados.recentes.map((item) => (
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
                        {nomeSituacao(item.situacao)}
                      </span>
                    </td>
                    <td data-label="Área responsável">{item.responsavel}</td>
                    <td data-label="Última movimentação">
                      <time dateTime={item.atualizadoEm}>
                        {dataMovimentacao(item.atualizadoEm, new Date(agora))}
                      </time>
                    </td>
                    <td data-label="Ação">
                      <div className="sc-pa-acoes">
                        <BotaoSeplag
                          icon="pi pi-eye"
                          tooltip="Visualizar solicitação"
                          aria-label={`Visualizar ${item.protocolo}`}
                          onClick={() => abrir(item, true)}
                        />
                        <BotaoSeplag
                          icon="pi pi-history"
                          tooltip="Histórico"
                          aria-label={`Histórico ${item.protocolo}`}
                          style={{ background: "#64748b", color: "#fff" }}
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
          <p className="sc-pa-vazio">
            Nenhuma solicitação registrada no período selecionado.
          </p>
        )}
      </Bloco>
    </div>
  );
}
