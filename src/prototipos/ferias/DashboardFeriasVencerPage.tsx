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
// Mesmo padrão dos dashboards do Ingresso (Dashboard do Ingresso e Dashboard Nomeados): breadcrumb, cabeçalho com
// última atualização, filtros, Visão geral em cards, abas, nota explicativa, Gráficos gerenciais e tabela.
import "../ingresso/dashboardIngresso.css";
import "./dashboardFeriasVencer.css";

const CORES: Record<FaixaVencimento, string> = {
  VENCIDO: "#B42318",
  ATE_30: "#E8730C",
  ATE_60: "#F2B233",
  ATE_90: "#7C8DA6",
  ACIMA_90: "#2F8A3B",
};
const COR_VAZIA = "#CBD5E1";
const ROTULO_CURTO: Record<FaixaVencimento, string> = {
  VENCIDO: "Vencidos",
  ATE_30: "Até 30 dias",
  ATE_60: "31 a 60 dias",
  ATE_90: "61 a 90 dias",
  ACIMA_90: "Mais de 90 dias",
};
const TODAS_FAIXAS = FAIXAS_VENCIMENTO.map((f) => f.valor);
type Aba = { id: string; rotulo: string; faixas: FaixaVencimento[] };
const ABAS: Aba[] = [
  { id: "todos", rotulo: "Todos", faixas: TODAS_FAIXAS },
  { id: "vencidos", rotulo: "Vencidos", faixas: ["VENCIDO"] },
  { id: "ate30", rotulo: "Até 30 dias", faixas: ["ATE_30"] },
  { id: "ate90", rotulo: "31 a 90 dias", faixas: ["ATE_60", "ATE_90"] },
  { id: "acima90", rotulo: "Mais de 90 dias", faixas: ["ACIMA_90"] },
];
const POR_PAGINA = 10;
const ROTA_AGENDAR = "/prototipos/sigep/ferias/nova/individual";

const n = (v: number) => v.toLocaleString("pt-BR");
const dataBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");
const isoCuiaba = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Cuiaba" });
const cor = (valor: string) => ({ "--di-cor": valor }) as CSSProperties;
const pct = (parte: number, total: number, casas = 1) =>
  (total ? (parte / total) * 100 : 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const plural = (qtd: number, singular: string, pluralTxt: string) => `${n(qtd)} ${qtd === 1 ? singular : pluralTxt}`;
const textoPrazo = (dias: number) =>
  dias < 0 ? `Vencido há ${-dias} dia${dias === -1 ? "" : "s"}` : dias === 0 ? "Vence hoje" : `Faltam ${dias} dia${dias === 1 ? "" : "s"}`;
const tomPrazo = (faixa: FaixaVencimento) =>
  faixa === "VENCIDO" ? "vermelho" : faixa === "ATE_30" ? "laranja" : faixa === "ACIMA_90" ? "verde" : "amarelo";

/** Dias sem agendamento agrupados por órgão ou vínculo, do maior para o menor. */
function agruparDias(linhas: readonly LinhaFeriasVencer[], campo: "orgao" | "tipoVinculo") {
  const mapa = new Map<string, { dias: number; periodos: number }>();
  for (const l of linhas) {
    const atual = mapa.get(l[campo]) ?? { dias: 0, periodos: 0 };
    atual.dias += l.saldoSemAgendamento;
    atual.periodos += 1;
    mapa.set(l[campo], atual);
  }
  return [...mapa.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.dias - a.dias || a.nome.localeCompare(b.nome, "pt-BR"));
}

function GraficoBarras({ titulo, linhas, campo, onSelecionar }: {
  titulo: string; linhas: readonly LinhaFeriasVencer[]; campo: "orgao" | "tipoVinculo"; onSelecionar: (valor: string) => void;
}) {
  const [todos, setTodos] = useState(false);
  const grupos = agruparDias(linhas, campo);
  const total = grupos.reduce((s, g) => s + g.dias, 0);
  const max = Math.max(1, ...grupos.map((g) => g.dias));
  return (
    <section className="di-panel" aria-label={titulo}>
      <header><h2>{titulo}</h2><span>Dias sem agendamento</span></header>
      {!grupos.length ? <p className="di-empty">Nenhum saldo para os filtros selecionados.</p> : (
        <div className="di-bars">
          {(todos ? grupos : grupos.slice(0, 10)).map((g) => (
            <button type="button" className="di-bar-row" key={g.nome} onClick={() => onSelecionar(g.nome)}
              title={`${g.nome}: ${plural(g.periodos, "período", "períodos")}`}
              aria-label={`Filtrar ${g.nome}: ${g.dias} dias sem agendamento`}>
              <span className="di-bar-label">{g.nome}</span>
              <span className="di-bar-track"><span className="di-bar-segment" style={{ width: `${(g.dias / max) * 100}%` }} /></span>
              <strong>{n(g.dias)} <small>{pct(g.dias, total, 0)}%</small></strong>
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
  const [selecionados, setSelecionados] = useState<Set<string>>(() => new Set());
  const [aviso, setAviso] = useState("");
  const [exportando, setExportando] = useState(false);
  const [erroExportacao, setErroExportacao] = useState("");
  const listaRef = useRef<HTMLElement>(null);

  const hoje = isoCuiaba(atualizado);
  const linhas = useMemo(() => montarFeriasAVencer(SERVIDORES_MOCK, registros, hoje), [registros, hoje]);
  const abaAtiva = ABAS.find((a) => a.id === aba) ?? ABAS[0];
  // Visão geral com todos os prazos; como nos outros dashboards, as abas recortam o que vem abaixo delas.
  const base = useMemo(() => filtrarFeriasAVencer(linhas, { ...filtros, faixas: TODAS_FAIXAS }), [linhas, filtros]);
  const visiveis = useMemo(() => base.filter((l) => abaAtiva.faixas.includes(l.faixa)), [base, abaAtiva]);
  const geral = indicadoresFeriasVencer(base);
  const ind = indicadoresFeriasVencer(visiveis);

  const orgaos = useMemo(() => [...new Set(linhas.map((l) => l.orgao))].sort((a, b) => a.localeCompare(b, "pt-BR")), [linhas]);
  const vinculos = useMemo(() => [...new Set(linhas.map((l) => l.tipoVinculo))].sort((a, b) => a.localeCompare(b, "pt-BR")), [linhas]);

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicio = (paginaAtual - 1) * POR_PAGINA;
  const paginadas = visiveis.slice(inicio, inicio + POR_PAGINA);
  const todosDaPagina = paginadas.length > 0 && paginadas.every((l) => selecionados.has(l.id));

  const irParaLista = () => listaRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  const atualizar = () => { setRegistros(carregarRegistros()); setAtualizado(new Date()); setAviso(""); };
  const limparSelecao = () => setSelecionados(new Set());
  const alterar = <K extends keyof FiltrosFeriasVencer>(campo: K, valor: FiltrosFeriasVencer[K]) => {
    setFiltros((atual) => ({ ...atual, [campo]: valor }));
    setPagina(1);
    limparSelecao();
  };
  const trocarAba = (id: string) => { setAba(id); setPagina(1); limparSelecao(); };
  const selecionarGrafico = (campo: "orgao" | "tipoVinculo") => (valor: string) => { alterar(campo, valor); irParaLista(); };
  const alternarLinha = (id: string) => setSelecionados((atual) => {
    const novo = new Set(atual);
    if (novo.has(id)) novo.delete(id); else novo.add(id);
    return novo;
  });
  const alternarPagina = () => setSelecionados((atual) => {
    const novo = new Set(atual);
    paginadas.forEach((l) => (todosDaPagina ? novo.delete(l.id) : novo.add(l.id)));
    return novo;
  });
  const notificar = (alvo: readonly LinhaFeriasVencer[]) => {
    const chefias = new Set(alvo.map((l) => `${l.orgao}|${l.setor}`)).size;
    setAviso(`Notificação enviada a ${plural(chefias, "chefia", "chefias")} sobre ${plural(alvo.length, "período", "períodos")} a vencer.`);
  };
  const notificarSelecionados = () => { notificar(visiveis.filter((l) => selecionados.has(l.id))); limparSelecao(); };
  const exportar = async () => {
    setExportando(true); setErroExportacao("");
    try {
      await exportarDashboardFeriasVencer(visiveis, [
        ["Prazo", abaAtiva.rotulo], ["Servidor", filtros.busca || "Todos"],
        ["Órgão/Entidade", filtros.orgao || "Todos"], ["Tipo de vínculo", filtros.tipoVinculo || "Todos"],
        ["Data de referência", dataBr(hoje)],
      ]);
    } catch {
      setErroExportacao("Não foi possível exportar o Excel. Tente novamente.");
    } finally {
      setExportando(false);
    }
  };

  const vencidos = ind.porFaixa.VENCIDO;
  const ate30 = ind.porFaixa.ATE_30;
  const kpis = [
    { titulo: "Servidores com saldo", valor: geral.servidores, cor: "#005996", icone: "pi-users", descricao: `${plural(geral.periodos, "período aquisitivo", "períodos aquisitivos")} sem agendamento.` },
    { titulo: "Períodos vencidos", valor: geral.porFaixa.VENCIDO.servidores, cor: "#B42318", icone: "pi-exclamation-triangle", descricao: `${n(geral.porFaixa.VENCIDO.dias)} dias. Agendamento de ofício obrigatório.` },
    { titulo: "Vencem em até 30 dias", valor: geral.porFaixa.ATE_30.servidores, cor: "#D97706", icone: "pi-clock", descricao: `${n(geral.porFaixa.ATE_30.dias)} dias. Registro até o dia 05 do mês anterior.` },
    { titulo: "Vencem em 31 a 90 dias", valor: geral.porFaixa.ATE_60.servidores + geral.porFaixa.ATE_90.servidores, cor: "#6D28D9", icone: "pi-calendar", descricao: "Períodos a planejar com a chefia." },
    { titulo: "Dias sem agendamento", valor: geral.diasSemAgendamento, cor: "#64748B", icone: "pi-calendar-times", descricao: `${n(geral.diasEmRisco)} dias em risco (${pct(geral.diasEmRisco, geral.diasSemAgendamento, 0)}%): vencidos ou até 90 dias.` },
  ];
  const contagemAba = (a: Aba) => base.filter((l) => a.faixas.includes(l.faixa)).length;
  const faixasDaAba = FAIXAS_VENCIMENTO.filter((f) => abaAtiva.faixas.includes(f.valor));

  return (
    <PrototypeSystemPage nomeSistema="GESTÃO DE PESSOAS" ambienteSistema="Teste" menuItems={menuGestaoPessoas}>
      <main className="di-page dfv-page"><div className="di-page-frame">
        <BreadcrumbSeplag divided items={[{ label: "Direitos e Benefícios", to: "/prototipos/sigep/direitos-beneficios" }, { label: "Dashboard de Férias a Vencer" }]} />
        <header className="di-heading">
          <div>
            <h1>Dashboard de Férias a Vencer</h1>
            <p>Acompanhe os períodos aquisitivos completos com saldo de férias sem agendamento e o prazo do período concessivo.</p>
          </div>
          <div className="di-update">
            <small>Última atualização: {atualizado.toLocaleString("pt-BR", { timeZone: "America/Cuiaba" })}</small>
            <div className="di-update-actions">
              <button type="button" onClick={atualizar}><i className="pi pi-refresh" aria-hidden="true" />Atualizar dados</button>
              <button type="button" className="di-export-excel" onClick={exportar} disabled={exportando} aria-busy={exportando}>
                <i className="pi pi-download" aria-hidden="true" />{exportando ? "Exportando..." : "Exportar Excel"}
              </button>
            </div>
          </div>
        </header>
        {erroExportacao && <p role="alert">{erroExportacao}</p>}

        <section className="di-filters" aria-label="Filtros do dashboard">
          <label>Servidor<input value={filtros.busca} placeholder="Pesquisar matrícula ou nome..." onChange={(e) => alterar("busca", e.target.value)} /></label>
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
          <button type="button" onClick={() => { setFiltros(filtrosFeriasVencerVazios); setPagina(1); limparSelecao(); }}>Limpar filtros</button>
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
              className={aba === a.id ? "active" : ""} onClick={() => trocarAba(a.id)}>
              {a.rotulo} <span className="dfv-tab-qtd">{n(contagemAba(a))}</span>
            </button>
          ))}
        </div>

        <div id="dfv-tab-panel" role="tabpanel" aria-labelledby={`dfv-tab-${abaAtiva.id}`}>
          {aviso && <p role="status" className="dfv-aviso"><i className="pi pi-check-circle" aria-hidden="true" />{aviso}</p>}

          {(vencidos.servidores > 0 || ate30.servidores > 0) && (
            <section className="dfv-banners" aria-label="Alertas de vencimento">
              {vencidos.servidores > 0 && (
                <article className="dfv-banner vermelho">
                  <i className="pi pi-exclamation-triangle" aria-hidden="true" />
                  <div>
                    <strong>{plural(vencidos.servidores, "período", "períodos")} com concessivo vencido · {n(vencidos.dias)} dias</strong>
                    <span>Agendamento de ofício obrigatório (US303 · RN021).</span>
                  </div>
                  <button type="button" onClick={() => { trocarAba("vencidos"); irParaLista(); }}>Resolver agora</button>
                </article>
              )}
              {ate30.servidores > 0 && (
                <article className="dfv-banner laranja">
                  <i className="pi pi-clock" aria-hidden="true" />
                  <div>
                    <strong>{plural(ate30.servidores, "período vence", "períodos vencem")} em até 30 dias · {n(ate30.dias)} dias</strong>
                    <span>Registro até o dia 05 do mês anterior ao usufruto.</span>
                  </div>
                  <button type="button" onClick={() => notificar(visiveis.filter((l) => l.faixa === "ATE_30"))}>Notificar chefias</button>
                </article>
              )}
            </section>
          )}

          <h2 className="di-section-title">Gráficos gerenciais</h2>
          <div className="di-charts">
            <section className="di-panel di-distribution dfv-prazo" aria-label="Saldo por prazo de vencimento">
              <header><h2>Saldo por Prazo de Vencimento</h2><span>{n(ind.diasSemAgendamento)} dias sem agendamento</span></header>
              <div className="dfv-prazo-barra" role="img" aria-label={faixasDaAba.map((f) => `${ROTULO_CURTO[f.valor]}: ${ind.porFaixa[f.valor].dias} dias`).join("; ")}>
                {faixasDaAba.filter((f) => ind.porFaixa[f.valor].dias > 0).map((f) => (
                  <span key={f.valor} style={{ flexGrow: ind.porFaixa[f.valor].dias, background: CORES[f.valor] }} title={`${ROTULO_CURTO[f.valor]}: ${n(ind.porFaixa[f.valor].dias)} dias`} />
                ))}
              </div>
              <div className="dfv-prazo-legenda">
                {faixasDaAba.map((f) => {
                  const { dias, servidores } = ind.porFaixa[f.valor];
                  return (
                    <div key={f.valor}>
                      <span><i style={{ background: dias ? CORES[f.valor] : COR_VAZIA }} />{ROTULO_CURTO[f.valor]}</span>
                      <p><strong>{n(dias)}</strong> dias · {pct(dias, ind.diasSemAgendamento)}%</p>
                      <small>{plural(servidores, "período", "períodos")}</small>
                    </div>
                  );
                })}
              </div>
            </section>
            <GraficoBarras titulo="Saldo por Órgão/Entidade" linhas={visiveis} campo="orgao" onSelecionar={selecionarGrafico("orgao")} />
            <GraficoBarras titulo="Saldo por Tipo de Vínculo" linhas={visiveis} campo="tipoVinculo" onSelecionar={selecionarGrafico("tipoVinculo")} />
          </div>

          <section ref={listaRef} className="di-panel dfv-lista" aria-label="Servidores com férias a vencer">
            <header>
              <h2>Servidores com Férias a Vencer · {plural(visiveis.length, "período", "períodos")}</h2>
              <span>Ordenado do mais urgente ao menos urgente</span>
            </header>
            <div className="dfv-selecao">
              <span>{plural(selecionados.size, "selecionado", "selecionados")}</span>
              <button type="button" disabled={!selecionados.size} onClick={notificarSelecionados} aria-label="Notificar chefias dos selecionados">
                <i className="pi pi-send" aria-hidden="true" />Notificar chefias
              </button>
            </div>
            <div className="di-table-wrap">
              <table aria-label="Férias a vencer">
                <thead>
                  <tr>
                    <th className="dfv-col-check"><input type="checkbox" aria-label="Selecionar todos da página" checked={todosDaPagina} onChange={alternarPagina} disabled={!paginadas.length} /></th>
                    <th>Servidor</th><th>Lotação</th><th>Período aquisitivo</th><th>Prazo do concessivo</th><th>Saldo</th><th className="dfv-col-acao">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {paginadas.map((l) => (
                    <tr key={l.id}>
                      <td className="dfv-col-check"><input type="checkbox" aria-label={`Selecionar ${l.nome}`} checked={selecionados.has(l.id)} onChange={() => alternarLinha(l.id)} /></td>
                      <td><strong>{l.nome}</strong><small className="dfv-bloco">{l.matricula} · {l.tipoVinculo} · {l.cargo}</small></td>
                      <td>{l.orgao}<small className="dfv-bloco">{l.setor}</small></td>
                      <td className="dfv-nowrap">{dataBr(l.periodoAquisitivoInicio)} – {dataBr(l.periodoAquisitivoFim)}</td>
                      <td>
                        <span className={`dfv-prazo-tag ${tomPrazo(l.faixa)}`}>{textoPrazo(l.diasParaVencer)}</span>
                        <small className="dfv-bloco">Fim: {dataBr(l.fimConcessivo)}</small>
                      </td>
                      <td>
                        <strong>{n(l.saldoSemAgendamento)} dias</strong>
                        {l.diasLancados > 0 ? <small className="dfv-bloco">{l.diasLancados} de {l.saldoPeriodo} já lançados</small> : null}
                      </td>
                      <td className="dfv-col-acao">
                        {l.faixa === "VENCIDO"
                          ? <Link className="dfv-btn dfv-btn-perigo" to={ROTA_AGENDAR} aria-label={`Agendar de ofício as férias de ${l.nome}`}>Agendar de ofício</Link>
                          : <Link className="dfv-btn dfv-btn-primario" to={ROTA_AGENDAR} aria-label={`Agendar férias de ${l.nome}`}>Agendar férias</Link>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!visiveis.length && <p className="di-empty">Nenhum servidor encontrado para os filtros selecionados.</p>}
            <div className="di-pagination">
              <span className="dfv-mostrando">{visiveis.length ? `Mostrando ${inicio + 1}–${inicio + paginadas.length} de ${plural(visiveis.length, "período", "períodos")}` : "Nenhum período"}</span>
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
