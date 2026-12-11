import { useEffect, useState } from "react";
import { ModalSeplag } from "@componentes/Modal";
import { listarRelatorios, type RelatorioGerado } from "./relatoriosStore";
const date = (value: string) =>
  new Date(value).toLocaleString("pt-BR", { timeZone: "America/Cuiaba" });
export function HistoricoRelatorios() {
  const [items, setItems] = useState<RelatorioGerado[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<RelatorioGerado | null>(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void listarRelatorios()
        .then((records) => {
          if (active) {
            setItems(records);
            setError("");
          }
        })
        .catch(() => {
          if (active)
            setError(
              "Não foi possível carregar o histórico de relatórios neste navegador.",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    refresh();
    window.addEventListener("siconform-relatorio-gerado", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("siconform-relatorio-gerado", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  useEffect(() => {
    if (!selected) return;
    const link = URL.createObjectURL(selected.arquivo);
    setUrl(link);
    return () => {
      URL.revokeObjectURL(link);
      setUrl("");
    };
  }, [selected]);
  const download = (item: RelatorioGerado) => {
    const link = URL.createObjectURL(item.arquivo);
    const anchor = document.createElement("a");
    anchor.href = link;
    anchor.download = item.nome;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(link), 1000);
  };
  const pages = Math.max(1, Math.ceil(items.length / 10));
  const current = Math.min(page, pages - 1);
  return (
    <section className="sc-relatorio-historico">
      <h2>Histórico de relatórios gerados</h2>
      <p>Arquivos e dados de geração salvos neste navegador.</p>
      {error && <p role="alert">{error}</p>}
      <div className="sc-tabela-wrap">
        <table
          className="sc-tabela"
          aria-label="Histórico de relatórios gerados"
        >
          <thead>
            <tr>
              {[
                "Arquivo",
                "Formato",
                "Período",
                "Solicitações",
                "Gerado por",
                "Área de atuação",
                "Data e hora da geração",
                "Ações",
              ].map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.slice(current * 10, (current + 1) * 10).map((item) => (
              <tr key={item.id}>
                <td>
                  <button
                    className="sc-relatorio-link"
                    onClick={() => download(item)}
                  >
                    {item.nome}
                  </button>
                </td>
                <td>{item.formato === "excel" ? "Excel" : "PDF"}</td>
                <td>
                  {item.inicio.split("-").reverse().join("/")} a{" "}
                  {item.fim.split("-").reverse().join("/")}
                </td>
                <td>{item.quantidade}</td>
                <td>{item.geradoPor}</td>
                <td>{item.area}</td>
                <td>{date(item.geradoEm)}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    aria-label={"Detalhes do relatório " + item.nome}
                  >
                    <i className="pi pi-eye" aria-hidden="true" /> Detalhes
                  </button>
                  <button
                    type="button"
                    onClick={() => download(item)}
                    aria-label={"Baixar " + item.nome}
                  >
                    <i className="pi pi-download" aria-hidden="true" /> Baixar
                  </button>
                </td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan={8}>
                  {loading
                    ? "Carregando histórico…"
                    : "Nenhum relatório gerado."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {items.length > 10 && (
        <nav
          className="sc-relatorio-pager"
          aria-label="Paginação do histórico de relatórios"
        >
          <button disabled={!current} onClick={() => setPage(current - 1)}>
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
      )}
      <ModalSeplag
        visible={Boolean(selected)}
        titulo="Detalhes do relatório gerado"
        fechar={() => setSelected(null)}
        tamanho="min(1050px, 94vw)"
      >
        {selected && (
          <>
            <p>
              <strong>{selected.nome}</strong>
            </p>
            <p>
              Gerado por {selected.geradoPor} · {date(selected.geradoEm)} ·{" "}
              {selected.area}
            </p>
            <p>
              Período: {selected.inicio.split("-").reverse().join("/")} a{" "}
              {selected.fim.split("-").reverse().join("/")} ·{" "}
              {selected.quantidade} solicitações
            </p>
            <dl className="sc-relatorio-auditoria">
              {Object.entries(selected.filtros).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>
                    {typeof value === "boolean"
                      ? value
                        ? "Sim"
                        : "Não"
                      : value || "Todos"}
                  </dd>
                </div>
              ))}
            </dl>
            <p>
              <strong>Colunas:</strong> {selected.colunas.join(", ")}
            </p>
            {selected.formato === "pdf" && url && (
              <iframe
                className="sc-relatorio-preview-pdf"
                src={url}
                title={selected.nome}
              />
            )}
            <button onClick={() => download(selected)}>Baixar arquivo</button>
          </>
        )}
      </ModalSeplag>
    </section>
  );
}
