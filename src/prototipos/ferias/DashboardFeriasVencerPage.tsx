import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { PrototypeSystemPage, menuGestaoPessoas } from "../PrototiposPage";
import { BreadcrumbSeplag } from "../../componentes/Breadcrumb";
import { carregarRegistros } from "./feriasMockDados";
import { SERVIDORES_MOCK } from "./servidoresFeriasMock";
import {
  FAIXAS_VENCIMENTO,
  filtrarFeriasAVencer,
  filtrosFeriasVencerVazios,
  indicadoresFeriasVencer,
  montarFeriasAVencer,
  type FaixaVencimento,
  type FiltrosFeriasVencer,
  type LinhaFeriasVencer,
} from "./feriasVencerModel";
import { exportarDashboardFeriasVencer } from "./exportarDashboardFeriasVencer";
// Mesmo layout do Dashboard do Ingresso: breadcrumb, cabeçalho com atualização/exportação, filtros,
// visão geral, abas, gráficos gerenciais, alertas e lista.
import "../ingresso/dashboardIngresso.css";
import "./dashboardFeriasVencer.css";

const CORES: Record<FaixaVencimento, string> = {
  VENCIDO: "#DC162C",
  ATE_30: "#EA580C",
  ATE_60: "#D97706",
  ATE_90: "#6D28D9",
  ACIMA_90: "#166534",
};
const ROTULO_CURTO: Record<FaixaVencimento, string> = {
  VENCIDO: "Vencidos",
  ATE_30: "Até 30 dias",
  ATE_60: "31 a 60 dias",
  ATE_90: "61 a 90 dias",
  ACIMA_90: "Mais de 90 dias",
};
const TODAS_FAIXAS = FAIXAS_VENCIMENTO.map((f) => f.valor);
const ABAS: { id: string; rotulo: string; icone: string; faixas: FaixaVencimento[] }[] = [
  { id: "todos", rotulo: "Todos", icone: "pi-th-large", faixas: TODAS_FAIXAS },
  { id: "vencidos", rotulo: "Vencidos", icone: "pi-exclamation-circle", faixas: ["VENCIDO"] },
  { id: "ate90", rotulo: "Vencem em até 90 dias", icone: "pi-clock", faixas: ["ATE_30", "ATE_60", "ATE_90"] },
  { id: "acima90", rotulo: "Vencem em mais de 90 dias", icone: "pi-calendar", faixas: ["ACIMA_90"] },
];
const POR_PAGINA = 10;
const ROTA_AGENDAR = "/prototipos/sigep/ferias/nova/individual";

const n = (v: number) => v.toLocaleString("pt-BR");
const dataBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");
const isoCuiaba = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Cuiaba" });
const cor = (valor: string) => ({ "--di-cor": valor }) as CSSProperties;
const pct = (parte: number, total: number) => (total ? (parte / total) * 100 : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const textoPrazo = (dias: number) =>
  dias < 0 ? `Vencido há ${-dias} dia${dias === -1 ? "" : "s"}` : dias === 0 ? "Vence hoje" : `Faltam ${dias} dia${dias === 1 ? "" : "s"}`;

/** Dias sem agendamento agrupados por órgão ou vínculo, do maior para o menor. */
function agruparDias(linhas: readonly LinhaFeriasVencer[], campo: "orgao" | "tipoVinculo") {
  const mapa = new Map<string, { dias: number; periodos: number; vencidos: number }>();
  for (const l of linhas) {
    const atual = mapa.get(l[campo]) ?? { dias: 0, periodos: 0, vencidos: 0 };
    atual.dias += l.saldoSemAgendamento;
    atual.periodos += 1;
    if (l.faixa === "VENCIDO") atual.vencidos += 1;
    mapa.set(l[campo], atual);
  }
  return [...mapa.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.dias - a.dias || a.nome.localeCompare(b.nome, "pt-BR"));
}

function GraficoBarras({ titulo, linhas, campo, onSelecionar }: {
  titulo: string; linhas: readonly LinhaFeriasVencer[]; campo: "orgao" | "tipoVinculo"; onSelecionar: (valor: string) => void;
}) {
  const [todos, setTodos] = useState(false);
  const grupos = agruparDias(linhas, campo);
  const max = Math.max(1, ...grupos.map((g) => g.dias));
  return (
    <section className="di-panel" aria-label={titulo}>
      <header><h2>{titulo}</h2><span>Dias de férias sem agendamento</span></header>
      {!grupos.length ? <p className="di-empty">Nenhum saldo para os filtros selecionados.</p> : (
        <div className="di-bars">
          {(todos ? grupos : grupos.slice(0, 10)).map((g) => (
            <button type="button" className="di-bar-row" key={g.nome} onClick={() => onSelecionar(g.nome)}
              title={`${g.nome}\n${n(g.periodos)} período(s) · ${n(g.vencidos)} vencido(s)`}
              aria-label={`Filtrar ${g.nome}: ${g.dias} dias sem agendamento`}>
              <span className="di-bar-label">{g.nome}</span>
              <span className="di-bar-track"><span className="di-bar-segment" style={{ width: `${(g.dias / max) * 100}%` }} /></span>
              <strong>{n(g.dias)}</strong>
            </button>
          ))}
        </div>
      )}
      <div className="di-chart-legend"><span className="di-legend-concurso"><i />Dias sem agendamento</span></div>
      {grupos.length > 10 && (
        <button type="button" className="di-text-button" onClick={() => setTodos(!todos)}>
          {todos ? "Mostrar os 10 primeiros" : `Consultar os demais ${campo === "orgao" ? "órgãos" : "vínculos"}`}
        </button>
      )}
    </section>
  );
}

export function DashboardFeriasVencerPage() {
  const [registros, setRegistros] = useState(carregarRegistros);
  const [atualizado, setAtualizado] = useState(() => new Date());
  const [filtros, setFiltros] = useState<FiltrosFeriasVencer>(filtrosFeriasVencerVazios);
  const [aba, setAba] = useState(ABAS[0].id);
  const [pagina, setPagina] = useState(1);
  const [exportando, setExportando] = useState(false);
  const [erroExportacao, setErroExportacao] = useState("");
  const listaRef = useRef<HTMLElement>(null);

  const hoje = isoCuiaba(atualizado);
  const linhas = useMemo(() => montarFeriasAVencer(SERVIDORES_MOCK, registros, hoje), [registros, hoje]);
  const abaAtiva = ABAS.find((a) => a.id === aba) ?? ABAS[0];
  // Visão geral: todos os prazos (como no Ingresso, as abas recortam só o que vem abaixo delas).
  const base = useMemo(() => filtrarFeriasAVencer(linhas, { ...filtros, faixas: TODAS_FAIXAS }), [linhas, filtros]);
  const visiveis = useMemo(() => filtrarFeriasAVencer(linhas, { ...filtros, faixas: abaAtiva.faixas }), [linhas, filtros, abaAtiva]);
  const geral = indicadoresFeriasVencer(base);
  const ind = indicadoresFeriasVencer(visiveis);

  const orgaos = useMemo(() => [...new Set(linhas.map((l) => l.orgao))].sort((a, b) => a.localeCompare(b, "pt-BR")), [linhas]);
  const vinculos = useMemo(() => [...new Set(linhas.map((l) => l.tipoVinculo))].sort((a, b) => a.localeCompare(b, "pt-BR")), [linhas]);

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const paginadas = visiveis.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

  const atualizar = () => { setRegistros(carregarRegistros()); setAtualizado(new Date()); };
  const alterar = <K extends keyof FiltrosFeriasVencer>(campo: K, valor: FiltrosFeriasVencer[K]) => {
    setFiltros((atual) => ({ ...atual, [campo]: valor }));
    setPagina(1);
  };
  const selecionar = (campo: "orgao" | "tipoVinculo") => (valor: string) => {
    alterar(campo, valor);
    listaRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };
  const exportar = async () => {
    setExportando(true); setErroExportacao("");
    try {
      await exportarDashboardFeriasVencer(visiveis, [
        ["Prazo", abaAtiva.rotulo], ["Servidor", filtros.busca || "Todos"],
        ["Órgão", filtros.orgao || "Todos"], ["Tipo de vínculo", filtros.tipoVinculo || "Todos"],
        ["Data de referência", dataBr(hoje)],
      ]);
    } catch {
      setErroExportacao("Não foi possível exportar o Excel. Tente novamente.");
    } finally {
      setExportando(false);
    }
  };

  const kpis = [
    { titulo: "Servidores com saldo", valor: geral.servidores, cor: "#005996", icone: "pi-users", descricao: `${n(geral.periodos)} período(s) aquisitivo(s) completado(s) sem agendamento.` },
    { titulo: "Períodos vencidos", valor: geral.porFaixa.VENCIDO.servidores, cor: CORES.VENCIDO, icone: "pi-exclamation-circle", descricao: "Concessivo encerrado; agendar de ofício (US303 RN021)." },
    { titulo: "Vencem em até 30 dias", valor: geral.porFaixa.ATE_30.servidores, cor: CORES.ATE_30, icone: "pi-clock", descricao: "Registro até o dia 05 do mês anterior ao usufruto." },
    { titulo: "Vencem em 31 a 90 dias", valor: geral.porFaixa.ATE_60.servidores + geral.porFaixa.ATE_90.servidores, cor: CORES.ATE_90, icone: "pi-calendar", descricao: "Planejar o agendamento com a chefia." },
    { titulo: "Dias sem agendamento", valor: geral.diasSemAgendamento, cor: "#475569", icone: "pi-calendar-times", descricao: `${n(geral.diasEmRisco)} dia(s) em risco (vencidos e até 90 dias).` },
  ];

  // Rosca: proporção de dias sem agendamento por prazo, no recorte da aba.
  const distribuicao = FAIXAS_VENCIMENTO.filter((f) => abaAtiva.faixas.includes(f.valor)).map((f) => ({ ...f, dias: ind.porFaixa[f.valor].dias, servidores: ind.porFaixa[f.valor].servidores }));
  let acumulado = 0;
  const gradiente = distribuicao.filter((f) => f.dias).map((f) => {
    const inicio = acumulado;
    acumulado += (f.dias / Math.max(1, ind.diasSemAgendamento)) * 100;
    return `${CORES[f.valor]} ${inicio}% ${acumulado}%`;
  }).join(",");

  const contagemPeriodos = new Map<string, number>();
  visiveis.forEach((l) => contagemPeriodos.set(`${l.matricula}|${l.tipoVinculo}`, (contagemPeriodos.get(`${l.matricula}|${l.tipoVinculo}`) ?? 0) + 1));
  const alertas = [
    ...visiveis.filter((l) => l.faixa === "VENCIDO" || l.faixa === "ATE_30").map((l) => ({
      id: l.id, linha: l, cor: CORES[l.faixa], icone: l.faixa === "VENCIDO" ? "pi-exclamation-triangle" : "pi-clock",
      texto: l.faixa === "VENCIDO"
        ? `Concessivo vencido em ${dataBr(l.fimConcessivo)} · ${n(l.saldoSemAgendamento)} dia(s) sem agendamento`
        : `Concessivo vence em ${l.diasParaVencer} dia(s) · ${dataBr(l.fimConcessivo)}`,
    })),
    ...[...new Map(visiveis.filter((l) => (contagemPeriodos.get(`${l.matricula}|${l.tipoVinculo}`) ?? 0) > 1).map((l) => [`${l.matricula}|${l.tipoVinculo}`, l])).values()].map((l) => ({
      id: `acumulo-${l.id}`, linha: l, cor: "#7B1FE0", icone: "pi-copy",
      texto: `Acúmulo de ${contagemPeriodos.get(`${l.matricula}|${l.tipoVinculo}`)} períodos aquisitivos com saldo`,
    })),
  ];

  return (
    <PrototypeSystemPage nomeSistema="GESTÃO DE PESSOAS" ambienteSistema="Teste" menuItems={menuGestaoPessoas}>
      <main className="di-page dfv-page"><div className="di-page-frame">
        <BreadcrumbSeplag divided items={[{ label: "Direitos e Benefícios", to: "/prototipos/sigep/direitos-beneficios" }, { label: "Dashboard de Férias a Vencer" }]} />
        <header className="di-heading">
          <div>
            <h1>Dashboard de Férias a Vencer</h1>
            <p>Servidores com período aquisitivo completado e saldo de férias sem agendamento. O período concessivo termina 12 meses após o fim do período aquisitivo.</p>
          </div>
          <div className="di-update">
            <small>Última atualização: {atualizado.toLocaleString("pt-BR", { timeZone: "America/Cuiaba" })}</small>
            <div className="di-update-actions">
              <button type="button" onClick={atualizar}><i className="pi pi-refresh" />Atualizar dados</button>
              <button type="button" className="di-export-excel" onClick={exportar} disabled={exportando} aria-busy={exportando}>
                <i className="pi pi-download" aria-hidden="true" />{exportando ? "Exportando..." : "Exportar Excel"}
              </button>
            </div>
          </div>
        </header>
        {erroExportacao && <p role="alert">{erroExportacao}</p>}

        <section className="di-filters" aria-label="Filtros do dashboard">
          <label>Servidor<input value={filtros.busca} placeholder="Matrícula ou nome" onChange={(e) => alterar("busca", e.target.value)} /></label>
          <label>Órgão/Entidade
            <select value={filtros.orgao} onChange={(e) => alterar("orgao", e.target.value)}>
              <option value="">Todos</option>
              {orgaos.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label>Tipo de vínculo
            <select value={filtros.tipoVinculo} onChange={(e) => alterar("tipoVinculo", e.target.value)}>
              <option value="">Todos</option>
              {vinculos.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
          <button type="button" className="di-clear" onClick={() => { setFiltros(filtrosFeriasVencerVazios); setPagina(1); }}>Limpar filtros</button>
        </section>

        <h2 className="di-section-title">Visão geral</h2>
        <section className="di-kpis" aria-label="Indicadores gerais">
          {kpis.map((k) => (
            <article key={k.titulo} style={cor(k.cor)}>
              <i className={`pi ${k.icone}`} aria-hidden="true" />
              <div><strong>{n(k.valor)}</strong><h3>{k.titulo}</h3><small>{k.descricao}</small></div>
              <span className={`pi ${k.icone} di-kpi-background-icon`} aria-hidden="true" />
            </article>
          ))}
        </section>

        <div className="di-type-tabs" role="tablist" aria-label="Prazo de vencimento">
          {ABAS.map((a) => (
            <button type="button" key={a.id} role="tab" id={`dfv-tab-${a.id}`} aria-controls="dfv-tab-panel" aria-selected={aba === a.id}
              className={aba === a.id ? "active" : ""} onClick={() => { setAba(a.id); setPagina(1); }}>
              <i className={`pi ${a.icone}`} aria-hidden="true" />{a.rotulo}
            </button>
          ))}
        </div>

        <div id="dfv-tab-panel" role="tabpanel" aria-labelledby={`dfv-tab-${abaAtiva.id}`}>
          <h2 className="di-section-title">Gráficos gerenciais</h2>
          <div className="di-charts">
            <GraficoBarras titulo="Saldo por Órgão/Entidade" linhas={visiveis} campo="orgao" onSelecionar={selecionar("orgao")} />
            <GraficoBarras titulo="Saldo por Tipo de Vínculo" linhas={visiveis} campo="tipoVinculo" onSelecionar={selecionar("tipoVinculo")} />
            <section className="di-panel di-distribution" aria-label="Distribuição do saldo">
              <header><h2>Distribuição do Saldo</h2><span>Dias sem agendamento por prazo de vencimento</span></header>
              <div className="di-donut-layout">
                <div className="di-donut" role="img" aria-label={`Distribuição de ${ind.diasSemAgendamento} dias por prazo`}
                  title={distribuicao.map((f) => `${ROTULO_CURTO[f.valor]}: ${f.dias}`).join("; ")}
                  style={{ background: gradiente ? `conic-gradient(${gradiente})` : "#e5eaf0" }}>
                  <div><strong>{n(ind.diasSemAgendamento)}</strong><small>dias</small></div>
                </div>
                <div className="di-distribution-legend">
                  {distribuicao.map((f) => (
                    <div key={f.valor} title={`${f.rotulo}: ${f.dias} dias · ${f.servidores} período(s)`}>
                      <i style={{ background: CORES[f.valor] }} /><span>{ROTULO_CURTO[f.valor]}</span>
                      <strong>{n(f.dias)}</strong><small>{pct(f.dias, ind.diasSemAgendamento)}%</small>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <section className="di-panel" aria-label="Alertas de férias">
            <header><h2>Alertas de Férias</h2><span>Concessivos vencidos, a vencer em até 30 dias e acúmulo de períodos</span></header>
            <div className="di-alerts">
              {alertas.map((a) => (
                <Link key={a.id} to={ROTA_AGENDAR} style={cor(a.cor)} aria-label={`${a.texto}: ${a.linha.nome}`}>
                  <i className={`pi ${a.icone}`} />
                  <div><strong>{a.texto}</strong><span>{a.linha.nome} · {a.linha.matricula} · {a.linha.orgao}</span></div>
                  <i className="pi pi-arrow-right" />
                </Link>
              ))}
            </div>
            {!alertas.length && <p className="di-empty">Nenhum alerta para os filtros selecionados.</p>}
          </section>

          <section ref={listaRef} className="di-panel" aria-label="Servidores com férias a vencer">
            <header><h2>Servidores com Férias a Vencer · {n(visiveis.length)}</h2><span>Do mais urgente para o menos urgente</span></header>
            <div className="di-table-wrap">
              <table aria-label="Férias a vencer">
                <thead>
                  <tr>
                    <th>Servidor</th><th>Matrícula / Vínculo</th><th>Órgão/Entidade</th><th>Período aquisitivo</th>
                    <th>Fim do concessivo</th><th>Prazo</th><th>Saldo sem agendamento</th><th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {paginadas.map((l) => (
                    <tr key={l.id}>
                      <td><strong>{l.nome}</strong><small className="dfv-bloco">{l.cargo}</small></td>
                      <td>{l.matricula}<small className="dfv-bloco">{l.tipoVinculo}</small></td>
                      <td>{l.orgao}<small className="dfv-bloco">{l.setor}</small></td>
                      <td>{dataBr(l.periodoAquisitivoInicio)} a {dataBr(l.periodoAquisitivoFim)}</td>
                      <td>{dataBr(l.fimConcessivo)}</td>
                      <td>
                        <span className="di-tag" style={{ ...cor(CORES[l.faixa]), color: CORES[l.faixa] }}>{ROTULO_CURTO[l.faixa]}</span>
                        <small className="dfv-bloco">{textoPrazo(l.diasParaVencer)}</small>
                      </td>
                      <td>
                        <strong>{n(l.saldoSemAgendamento)} dias</strong>
                        {l.diasLancados > 0 ? <small className="dfv-bloco">{l.diasLancados} de {l.saldoPeriodo} já lançados</small> : null}
                      </td>
                      <td><Link to={ROTA_AGENDAR} aria-label={`Agendar férias de ${l.nome}`}>Agendar férias</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!visiveis.length && <p className="di-empty">Nenhum servidor encontrado para os filtros selecionados.</p>}
            <div className="di-pagination">
              <button type="button" disabled={paginaAtual === 1} onClick={() => setPagina(paginaAtual - 1)}>Anterior</button>
              <span aria-current="page">{paginaAtual} de {totalPaginas}</span>
              <button type="button" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(paginaAtual + 1)}>Próxima</button>
            </div>
          </section>
        </div>
      </div></main>
    </PrototypeSystemPage>
  );
}
