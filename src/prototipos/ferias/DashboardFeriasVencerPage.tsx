import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PrototypeSystemPage, menuGestaoPessoas } from "../PrototiposPage";
import { carregarRegistros } from "./feriasMockDados";
import { SERVIDORES_MOCK } from "./servidoresFeriasMock";
import {
  FAIXAS_VENCIMENTO,
  distribuicaoPorOrgao,
  filtrarFeriasAVencer,
  filtrosFeriasVencerVazios,
  indicadoresFeriasVencer,
  montarFeriasAVencer,
  type FaixaVencimento,
  type FiltrosFeriasVencer,
} from "./feriasVencerModel";
// Mesmo layout do Dashboard de vagas (Controle de Vagas): cabeçalho, filtros, KPIs, rosca + barras,
// resumo em tabela e pontos de atenção.
import "../controleVagas/dashboardConsolidado.css";
import "./dashboardFeriasVencer.css";

const CORES: Record<FaixaVencimento, string> = {
  VENCIDO: "#c2353f",
  ATE_30: "#df8a14",
  ATE_60: "#b7791f",
  ATE_90: "#1686de",
  ACIMA_90: "#2d9b69",
};
const TOM_KPI: Record<FaixaVencimento, string> = {
  VENCIDO: "red", ATE_30: "orange", ATE_60: "orange", ATE_90: "blue", ACIMA_90: "green",
};
const ROTULO_CURTO: Record<FaixaVencimento, string> = {
  VENCIDO: "Vencidos",
  ATE_30: "Até 30 dias",
  ATE_60: "31 a 60 dias",
  ATE_90: "61 a 90 dias",
  ACIMA_90: "Mais de 90 dias",
};
const POR_PAGINA = 10;

const n = (v: number) => v.toLocaleString("pt-BR");
const dataBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");
const hojeCuiaba = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Cuiaba" });
const textoPrazo = (dias: number) =>
  dias < 0 ? `Vencido há ${-dias} dia${dias === -1 ? "" : "s"}` : dias === 0 ? "Vence hoje" : `Faltam ${dias} dia${dias === 1 ? "" : "s"}`;

export function DashboardFeriasVencerPage() {
  const navigate = useNavigate();
  const hoje = hojeCuiaba();
  const linhas = useMemo(() => montarFeriasAVencer(SERVIDORES_MOCK, carregarRegistros(), hoje), [hoje]);
  const [filtros, setFiltros] = useState<FiltrosFeriasVencer>(filtrosFeriasVencerVazios);
  const [pagina, setPagina] = useState(1);
  const listaRef = useRef<HTMLElement>(null);

  const visiveis = useMemo(() => filtrarFeriasAVencer(linhas, filtros), [linhas, filtros]);
  const ind = useMemo(() => indicadoresFeriasVencer(visiveis), [visiveis]);
  const porOrgao = useMemo(() => distribuicaoPorOrgao(visiveis), [visiveis]);
  const maiorOrgao = Math.max(1, ...porOrgao.map((o) => o.dias));

  const orgaos = useMemo(() => [...new Set(linhas.map((l) => l.orgao))].sort(), [linhas]);
  const vinculos = useMemo(() => [...new Set(linhas.map((l) => l.tipoVinculo))].sort(), [linhas]);

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const paginadas = visiveis.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

  const alterar = <K extends keyof FiltrosFeriasVencer>(campo: K, valor: FiltrosFeriasVencer[K]) => {
    setFiltros((atual) => ({ ...atual, [campo]: valor }));
    setPagina(1);
  };
  // Mesmo comportamento dos "Tipos de vagas": ao menos um prazo continua marcado.
  const alternarFaixa = (faixa: FaixaVencimento) => {
    const atual = filtros.faixas;
    if (atual.includes(faixa)) {
      if (atual.length > 1) alterar("faixas", atual.filter((f) => f !== faixa));
    } else {
      alterar("faixas", FAIXAS_VENCIMENTO.map((f) => f.valor).filter((f) => f === faixa || atual.includes(f)));
    }
  };
  const verOrgao = (orgao: string) => {
    alterar("orgao", orgao);
    listaRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };

  // Rosca: proporção de dias sem agendamento por faixa.
  let acumulado = 0;
  const fatias = FAIXAS_VENCIMENTO.filter((f) => ind.porFaixa[f.valor].dias > 0).map((f) => {
    const inicio = acumulado;
    acumulado += (ind.porFaixa[f.valor].dias / ind.diasSemAgendamento) * 100;
    return `${CORES[f.valor]} ${inicio}% ${acumulado}%`;
  });
  const fundoRosca = fatias.length ? `conic-gradient(${fatias.join(", ")})` : "#dff0ff";

  return (
    <PrototypeSystemPage nomeSistema="GESTÃO DE PESSOAS" ambienteSistema="Teste" menuItems={menuGestaoPessoas}>
      <main className="controle-vagas-dashboard dfv-dashboard">
        <section className="controle-vagas-dashboard-header">
          <h1>Dashboard de Férias a Vencer</h1>
          <p>
            Servidores com período aquisitivo completado e saldo de férias sem agendamento. O período concessivo termina
            12 meses após o fim do período aquisitivo. Referência: {dataBr(hoje)}.
          </p>
        </section>

        <section className="controle-vagas-dashboard-card controle-vagas-dashboard-filters">
          <div className="controle-vagas-dashboard-field controle-vagas-dashboard-types">
            <span>Prazo de vencimento</span>
            <div>
              {FAIXAS_VENCIMENTO.map((f) => (
                <label key={f.valor}>
                  <input type="checkbox" checked={filtros.faixas.includes(f.valor)} onChange={() => alternarFaixa(f.valor)} />
                  <span>{ROTULO_CURTO[f.valor]}</span>
                </label>
              ))}
            </div>
          </div>
          <label className="controle-vagas-dashboard-field">
            <span>Órgão</span>
            <select value={filtros.orgao} onChange={(e) => alterar("orgao", e.target.value)}>
              <option value="">Todos</option>
              {orgaos.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label className="controle-vagas-dashboard-field">
            <span>Tipo de vínculo</span>
            <select value={filtros.tipoVinculo} onChange={(e) => alterar("tipoVinculo", e.target.value)}>
              <option value="">Todos</option>
              {vinculos.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
          <button type="button" className="controle-vagas-dashboard-clear" onClick={() => { setFiltros(filtrosFeriasVencerVazios); setPagina(1); }}>
            <i className="pi pi-refresh" /> Limpar
          </button>
        </section>

        <section className="controle-vagas-dashboard-kpis" aria-label="Indicadores de férias a vencer">
          <Kpi label="Servidores com saldo" value={ind.servidores} icon="pi pi-users" tone="blue" />
          {FAIXAS_VENCIMENTO.filter((f) => filtros.faixas.includes(f.valor)).map((f) => (
            <Kpi key={f.valor} label={ROTULO_CURTO[f.valor]} value={ind.porFaixa[f.valor].servidores} icon={f.valor === "VENCIDO" ? "pi pi-exclamation-circle" : "pi pi-clock"} tone={TOM_KPI[f.valor]} />
          ))}
          <Kpi label="Dias em risco (até 90 dias)" value={ind.diasEmRisco} icon="pi pi-calendar-times" tone="purple" />
        </section>

        <section className="controle-vagas-dashboard-grid">
          <article className="controle-vagas-dashboard-card controle-vagas-dashboard-distribution" aria-label="Distribuição do saldo">
            <header><div><h2>Distribuição do saldo</h2><p>Dias de férias sem agendamento por prazo.</p></div></header>
            <div className="dfv-ring" style={{ background: fundoRosca }}>
              <div><strong>{n(ind.diasSemAgendamento)}</strong><span>dias</span></div>
            </div>
            <ul>
              {FAIXAS_VENCIMENTO.filter((f) => filtros.faixas.includes(f.valor)).map((f) => (
                <li key={f.valor}><i style={{ background: CORES[f.valor] }} /><span>{ROTULO_CURTO[f.valor]}</span><strong>{n(ind.porFaixa[f.valor].dias)}</strong></li>
              ))}
            </ul>
          </article>
          <article className="controle-vagas-dashboard-card controle-vagas-dashboard-bars" aria-label="Saldo por órgão">
            <header><div><h2>Saldo por órgão</h2><p>Dias sem agendamento em cada órgão. Clique para ver os servidores.</p></div></header>
            {porOrgao.length ? porOrgao.map((o) => (
              <button type="button" key={o.orgao} onClick={() => verOrgao(o.orgao)}>
                <span>{o.orgao}<small>{n(o.total)} período(s) · {n(o.faixas.VENCIDO)} vencido(s)</small></span>
                <i><b style={{ width: Math.max((o.dias / maiorOrgao) * 100, 2) + "%" }} /></i>
                <strong>{n(o.dias)}</strong>
              </button>
            )) : <p className="controle-vagas-dashboard-empty">Nenhum órgão atende aos filtros selecionados.</p>}
          </article>
        </section>

        <section className="controle-vagas-dashboard-card controle-vagas-dashboard-table-card">
          <header><div><h2>Resumo por órgão</h2><p>Quantidade de períodos aquisitivos por prazo de vencimento.</p></div></header>
          <div className="controle-vagas-dashboard-table-wrap">
            <table aria-label="Resumo por órgão">
              <thead>
                <tr>
                  <th>Órgão</th>
                  {FAIXAS_VENCIMENTO.map((f) => <th key={f.valor}>{ROTULO_CURTO[f.valor]}</th>)}
                  <th>Dias sem agendamento</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {porOrgao.map((o) => (
                  <tr key={o.orgao}>
                    <td><strong>{o.orgao}</strong><small>{n(o.total)} período(s) aquisitivo(s)</small></td>
                    {FAIXAS_VENCIMENTO.map((f) => (
                      <td key={f.valor} className={f.valor === "VENCIDO" && o.faixas.VENCIDO ? "dfv-negative" : undefined}>{n(o.faixas[f.valor])}</td>
                    ))}
                    <td><strong>{n(o.dias)}</strong></td>
                    <td><button type="button" aria-label={"Ver servidores de " + o.orgao} onClick={() => verOrgao(o.orgao)}><i className="pi pi-arrow-right" /></button></td>
                  </tr>
                ))}
                {!porOrgao.length && <tr><td colSpan={8} className="controle-vagas-dashboard-empty">Nenhuma informação encontrada.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section ref={listaRef} className="controle-vagas-dashboard-card controle-vagas-dashboard-table-card">
          <header className="dfv-lista-header">
            <div><h2>Servidores com férias a vencer</h2><p>Do mais urgente para o menos urgente.</p></div>
            <label className="controle-vagas-dashboard-field dfv-busca">
              <span>Servidor</span>
              <input value={filtros.busca} placeholder="Matrícula ou nome" onChange={(e) => alterar("busca", e.target.value)} />
            </label>
          </header>
          <div className="controle-vagas-dashboard-table-wrap">
            <table aria-label="Férias a vencer">
              <thead>
                <tr>
                  <th>Servidor</th>
                  <th>Matrícula / Vínculo</th>
                  <th>Lotação</th>
                  <th>Período aquisitivo</th>
                  <th>Fim do concessivo</th>
                  <th>Prazo</th>
                  <th>Saldo sem agendamento</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {paginadas.map((l) => (
                  <tr key={l.id}>
                    <td><strong>{l.nome}</strong><small>{l.cargo}</small></td>
                    <td>{l.matricula}<small className="dfv-bloco">{l.tipoVinculo}</small></td>
                    <td>{l.orgao}<small className="dfv-bloco">{l.setor}</small></td>
                    <td>{dataBr(l.periodoAquisitivoInicio)} a {dataBr(l.periodoAquisitivoFim)}</td>
                    <td>{dataBr(l.fimConcessivo)}</td>
                    <td>
                      <span className="dfv-badge" style={{ color: CORES[l.faixa], borderColor: CORES[l.faixa] }}>{ROTULO_CURTO[l.faixa]}</span>
                      <small className="dfv-bloco">{textoPrazo(l.diasParaVencer)}</small>
                    </td>
                    <td>
                      <strong>{n(l.saldoSemAgendamento)} dias</strong>
                      {l.diasLancados > 0 ? <small className="dfv-bloco">{l.diasLancados} de {l.saldoPeriodo} já lançados</small> : null}
                    </td>
                    <td>
                      <button type="button" title="Agendar férias" aria-label={"Agendar férias de " + l.nome} onClick={() => navigate("/prototipos/sigep/ferias/nova/individual")}>
                        <i className="pi pi-calendar-plus" />
                      </button>
                    </td>
                  </tr>
                ))}
                {!paginadas.length && <tr><td colSpan={8} className="controle-vagas-dashboard-empty">Nenhum servidor encontrado para os filtros informados.</td></tr>}
              </tbody>
            </table>
          </div>
          <nav className="dfv-paginacao" aria-label="Paginação de férias a vencer">
            <span>{n(visiveis.length)} registro{visiveis.length === 1 ? "" : "s"}</span>
            <button type="button" aria-label="Página anterior" disabled={paginaAtual === 1} onClick={() => setPagina(paginaAtual - 1)}><i className="pi pi-angle-left" /></button>
            <span aria-current="page">{paginaAtual} de {totalPaginas}</span>
            <button type="button" aria-label="Próxima página" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(paginaAtual + 1)}><i className="pi pi-angle-right" /></button>
          </nav>
        </section>

        <section className="controle-vagas-dashboard-card controle-vagas-dashboard-alerts">
          <header><div><h2>Pontos de atenção</h2><p>Leitura operacional da seleção atual.</p></div></header>
          <div>
            <Alerta icon="pi pi-exclamation-circle" title="Períodos concessivos vencidos" value={ind.porFaixa.VENCIDO.servidores} description="O saldo continua disponível; cabe à Gestão de Pessoas agendar de ofício (US303 RN021)." />
            <Alerta icon="pi pi-clock" title="Vencem em até 30 dias" value={ind.porFaixa.ATE_30.servidores} description="Lembre do prazo de registro: dia 05 do mês anterior ao início do usufruto." />
            <Alerta icon="pi pi-copy" title="Servidores com acúmulo de períodos" value={ind.servidoresComAcumulo} description="Mais de um período aquisitivo com saldo sem agendamento." />
          </div>
        </section>
      </main>
    </PrototypeSystemPage>
  );
}

function Kpi({ label, value, icon, tone }: { label: string; value: number; icon: string; tone: string }) {
  return <article className={"controle-vagas-dashboard-kpi " + tone}><i className={icon} /><div><span>{label}</span><strong>{n(value)}</strong></div></article>;
}
function Alerta({ icon, title, value, description }: { icon: string; title: string; value: number; description: string }) {
  return <article><i className={icon} /><div><strong>{title}</strong><span>{description}</span></div><b>{n(value)}</b></article>;
}
