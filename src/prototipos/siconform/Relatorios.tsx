import { HistoricoRelatorios } from "./HistoricoRelatorios";
import { salvarRelatorio } from "./relatoriosStore";
import { USUARIO_SICONFORM_LOGADO } from "./model";
import { useMemo, useState } from "react";
import { pertenceAoUsuario, SITUACOES, type Chamado } from "./model";
import "./relatorios.css";
export const diaSolicitacao = (value: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Cuiaba",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
export type FiltrosExtras = {
  orgao?: string;
  responsavel?: string;
  solicitante?: string;
  prioridade?: string;
  competencia?: string;
};
export function filtrarRelatorio(
  items: Chamado[],
  inicio: string,
  fim: string,
  minhas: boolean,
  situacao: string,
  extras: FiltrosExtras = {},
) {
  return items
    .filter((item) => {
      const dia = diaSolicitacao(item.criadoEm);
      return (
        dia >= inicio &&
        dia <= fim &&
        (!minhas || pertenceAoUsuario(item)) &&
        (!situacao || item.situacao === situacao) &&
        Object.entries(extras).every(
          ([key, value]) =>
            !value ||
            (key === "prioridade"
              ? item.prioridade || "A definir"
              : item[key as keyof FiltrosExtras]) === value,
        )
      );
    })
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}
const numero = (item: Chamado) =>
  item.protocolo.replace(
    /^SC-(\d{4})-(\d+)$/,
    (_, ano, num) => `${num.padStart(4, "0")}/${ano}`,
  );
const columns = [
  "Solicitação",
  "Data de abertura",
  "Assunto",
  "Solicitante",
  "Órgão",
  "Competência",
  "Folha",
  "Situação",
  "Prioridade",
  "Área responsável",
];
const values = (item: Chamado) => [
  numero(item),
  new Date(item.criadoEm).toLocaleString("pt-BR", {
    timeZone: "America/Cuiaba",
  }),
  item.assunto,
  item.solicitante,
  item.orgao,
  item.competencia,
  `${item.numeroFolha} — ${item.nomeFolha}`,
  item.situacao,
  item.prioridade || "A definir",
  item.responsavel,
];
type ConfigRelatorio = {
  inicio: string;
  fim: string;
  minhas: boolean;
  situacao: string;
  extras: FiltrosExtras;
  cols: number[];
};
export function Relatorios({
  chamados,
  abrir,
  area = "Setorial",
}: {
  area?: string;
  chamados: Chamado[];
  abrir: (item: Chamado) => void;
}) {
  const hoje = diaSolicitacao(new Date().toISOString());
  const first = new Date();
  first.setDate(first.getDate() - 29);
  const [inicio, setInicio] = useState(diaSolicitacao(first.toISOString()));
  const [fim, setFim] = useState(hoje);
  const [minhas, setMinhas] = useState(true);
  const [situacao, setSituacao] = useState("");
  const [extras, setExtras] = useState<FiltrosExtras>({});
  const [selectedCols, setSelectedCols] = useState(
    columns.map((_, index) => index),
  );
  const [preset, setPreset] = useState("30");
  const [aplicado, setAplicado] = useState<{
    inicio: string;
    fim: string;
    minhas: boolean;
    situacao: string;
    extras: FiltrosExtras;
    cols: number[];
  } | null>(null);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const rows = useMemo(
    () =>
      aplicado
        ? filtrarRelatorio(
            chamados,
            aplicado.inicio,
            aplicado.fim,
            aplicado.minhas,
            aplicado.situacao,
            aplicado.extras,
          )
        : [],
    [chamados, aplicado],
  );
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const current = Math.min(page, pages - 1);
  const valid = Boolean(inicio && fim && inicio <= fim && fim <= hoje);
  const activeCols = aplicado?.cols ?? selectedCols;
  const labels: Record<keyof FiltrosExtras, string> = {
    orgao: "Órgão",
    responsavel: "Área responsável",
    solicitante: "Solicitante",
    prioridade: "Prioridade",
    competencia: "Competência",
  };
  const criteria = aplicado
    ? Object.entries(aplicado.extras)
        .filter(([, value]) => value)
        .map(
          ([key, value]) => labels[key as keyof FiltrosExtras] + ": " + value,
        )
        .join(" · ")
    : "";
  const options = (key: keyof FiltrosExtras) =>
    [
      ...new Set(
        chamados
          .map((item) =>
            key === "prioridade" ? item.prioridade || "A definir" : item[key],
          )
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const exportar = async (
    format: "excel",
    snapshot?: ConfigRelatorio,
    baixar = true,
  ) => {
    const config = snapshot || aplicado;
    if (!config) return;
    const aplicado = config;
    const activeCols = config.cols;
    const rows = filtrarRelatorio(
      chamados,
      config.inicio,
      config.fim,
      config.minhas,
      config.situacao,
      config.extras,
    );
    const criteria = Object.entries(config.extras)
      .filter(([, value]) => value)
      .map(([key, value]) => labels[key as keyof FiltrosExtras] + ": " + value)
      .join(" · ");
    if (!aplicado) return;
    setBusy(format);
    setError("");
    try {
      let blob: Blob;
      const file = `solicitacoes-${aplicado.inicio}-a-${aplicado.fim}`;
      const {gerarPlanilhaRelatorio}=await import('./relatorioExcel');
      const buffer=await gerarPlanilhaRelatorio(activeCols.map(index=>columns[index]),rows.map(item=>activeCols.map(index=>values(item)[index])),[
        ['SICONFORME — Relatório de solicitações'],
        ['Período de abertura',aplicado.inicio,aplicado.fim],
        ['Escopo',aplicado.minhas?'Minhas solicitações':'Todas as solicitações','Situação',aplicado.situacao||'Todas'],
        ['Filtros',criteria||'Sem refinamentos adicionais'],
      ]);
      blob=new Blob([buffer as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      const stamp = new Date().toISOString();
      const filename =
        file +
        "-" +
        stamp.replace(/[:.]/g, "-") +
        ".xlsx";
      await salvarRelatorio({
        id: crypto.randomUUID(),
        nome: filename,
        formato: format,
        geradoPor: USUARIO_SICONFORM_LOGADO.nome,
        geradoEm: stamp,
        area,
        inicio: aplicado.inicio,
        fim: aplicado.fim,
        quantidade: rows.length,
        filtros: {
          "Minhas solicitações": aplicado.minhas,
          Situação: aplicado.situacao,
          ...Object.fromEntries(
            Object.entries(aplicado.extras).map(([key, value]) => [
              labels[key as keyof FiltrosExtras],
              value || "",
            ]),
          ),
        },
        colunas: activeCols.map((index) => columns[index]),
        arquivo: blob,
      });
      window.dispatchEvent(new Event("siconform-relatorio-gerado"));
      if (baixar) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setError(
        "Não foi possível gerar e anexar o relatório ao histórico. Tente novamente.",
      );
    } finally {
      setBusy("");
    }
  };
  return (
    <section className="sc-relatorios">
      <header>
        <h1>Gerar Relatórios</h1>
        <p>
          Consulte e exporte as solicitações realizadas por período de abertura.
        </p>
      </header>
      <form
        className="sc-relatorio-filtros"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) {
            setError(
              "Informe um período válido, com início até o fim e sem datas futuras.",
            );
            return;
          }
          setError("");
          if (!selectedCols.length) {
            setError("Selecione ao menos uma coluna para o relatório.");
            return;
          }
          const config = {
            inicio,
            fim,
            minhas,
            situacao,
            extras: { ...extras },
            cols: [...selectedCols],
          };
          setAplicado(config);
          void exportar("excel", config, false);
          setPage(0);
        }}
      >
        <label>
          Período
          <select
            value={preset}
            onChange={(event) => {
              const value = event.target.value;
              setPreset(value);
              if (value !== "custom") {
                const start = new Date(hoje + "T12:00:00-04:00");
                if (value === "month") start.setUTCDate(1);
                else start.setUTCDate(start.getUTCDate() - Number(value) + 1);
                setInicio(diaSolicitacao(start.toISOString()));
                setFim(hoje);
              }
            }}
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="month">Mês atual</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        <label>
          Data inicial
          <input
            required
            type="date"
            max={fim || hoje}
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value);
              setPreset("custom");
            }}
          />
        </label>
        <label>
          Data final
          <input
            required
            type="date"
            min={inicio}
            max={hoje}
            value={fim}
            onChange={(e) => {
              setFim(e.target.value);
              setPreset("custom");
            }}
          />
        </label>
        <label>
          Situação
          <select
            value={situacao}
            onChange={(e) => setSituacao(e.target.value)}
          >
            <option value="">Todas</option>
            {SITUACOES.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        {(Object.keys(labels) as (keyof FiltrosExtras)[]).map((key) => (
          <label key={key}>
            {labels[key]}
            <select
              value={extras[key] || ""}
              onChange={(e) => setExtras({ ...extras, [key]: e.target.value })}
            >
              <option value="">Todos</option>
              {options(key).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        ))}
        <fieldset className="sc-relatorio-colunas">
          <legend>Colunas do relatório</legend>
          <div>
            <button
              type="button"
              onClick={() => setSelectedCols(columns.map((_, index) => index))}
            >
              Selecionar todas
            </button>
            <button
              type="button"
              onClick={() => setSelectedCols([0, 2, 3, 4, 7, 9])}
            >
              Colunas essenciais
            </button>
          </div>
          {columns.map((label, index) => (
            <label key={label}>
              <input
                type="checkbox"
                checked={selectedCols.includes(index)}
                onChange={(e) =>
                  setSelectedCols(
                    e.target.checked
                      ? [...selectedCols, index].sort((a, b) => a - b)
                      : selectedCols.filter((value) => value !== index),
                  )
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="sc-relatorio-minhas">
          <input
            type="checkbox"
            checked={minhas}
            onChange={(e) => setMinhas(e.target.checked)}
          />
          Minhas solicitações
        </label>
        <button
          type="submit"
          disabled={!valid || !selectedCols.length || Boolean(busy)}
        >
          <i className="pi pi-file" aria-hidden="true" /> Gerar relatório
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {!aplicado ? (
        <p className="sc-relatorio-empty">
          Selecione o período e clique em Gerar relatório.
        </p>
      ) : (
        <>
          <div className="sc-relatorio-resultados">
            <div>
              <strong>{rows.length} solicitações encontradas</strong>
              <p>
                Período de abertura:{" "}
                {aplicado.inicio.split("-").reverse().join("/")} a{" "}
                {aplicado.fim.split("-").reverse().join("/")} ·{" "}
                {aplicado.minhas
                  ? "Minhas solicitações"
                  : "Todas as solicitações"}{" "}
                · {aplicado.situacao || "Todas as situações"}
                {criteria && " · " + criteria}
              </p>
            </div>
            <div className="sc-relatorio-exportar">
              <button
                type="button"
                disabled={!rows.length || Boolean(busy)}
                onClick={() => void exportar("excel")}
              >
                <i className="pi pi-file-excel" aria-hidden="true" />
                {busy === "excel" ? "Gerando…" : "Exportar Excel"}
              </button>
            </div>
          </div>
          <div className="sc-tabela-wrap">
            <table className="sc-tabela">
              <thead>
                <tr>
                  {activeCols.map((index) => (
                    <th key={index}>{columns[index]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(current * 10, (current + 1) * 10).map((item) => (
                  <tr key={item.id}>
                    {activeCols.map((index) => (
                      <td key={index}>
                        {index === 0 ? (
                          <button
                            className="sc-relatorio-link"
                            onClick={() => abrir(item)}
                          >
                            {values(item)[index]}
                          </button>
                        ) : (
                          values(item)[index]
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={activeCols.length}>
                      Nenhuma solicitação encontrada no período selecionado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <nav
            className="sc-relatorio-pager"
            aria-label="Paginação do relatório"
          >
            <button
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              Anterior
            </button>
            <span>
              {current + 1} de {pages}
            </span>
            <button
              disabled={current === pages - 1}
              onClick={() => setPage(current + 1)}
            >
              Próxima
            </button>
          </nav>
        </>
      )}
      <HistoricoRelatorios />
    </section>
  );
}
