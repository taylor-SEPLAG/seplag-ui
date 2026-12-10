import { v2ExceptionUsage } from "./v2Dependencies";
import { useState } from "react";
import {
  v2CloseException,
  v2Date,
  v2Persist,
  v2Status,
  v2TableDisplayId,
  type V2Record,
} from "./v2Store";
import { V2Tags, V2RecordStatus } from "./V2Shared";
export function V2Exceptions({
  commissioned = false,
  parent,
  exceptions,
  actions,
}: {
  commissioned?: boolean;
  parent: V2Record;
  exceptions: V2Record[];
  actions: (record: V2Record) => React.ReactNode;
}) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const pages = Math.max(1, Math.ceil(exceptions.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = exceptions.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  return (
    <section
      className={
        commissioned ? "v2-commissioned-exceptions" : "v2-nested-exceptions"
      }
    >
      <header>
        <div>
          <h4>
            {commissioned
              ? "Exceções cadastradas"
              : "Exceções da tabela " + v2TableDisplayId(parent)}
          </h4>
        </div>
      </header>
      <div className="v2-table-wrap">
        <table
          className="v2-table v2-inner"
          aria-label={"Exceções da tabela " + v2TableDisplayId(parent)}
        >
          <thead>
            <tr>
              {[
                "ID",
                ...(commissioned ? ["Jornada", "Tipo(s) de Vínculo"] : []),
                "Perfil Profissional",
                "Local de Lotação",
                "Horas Trabalhadas",
                "Versão",
                "Ano",
                "Vigência",
                "Situação",
                "Ações",
              ].map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.id}>
                <td>{v2TableDisplayId(item)}</td>
                {commissioned && (
                  <>
                    <td>{item.jornada || "-"}</td>
                    <td>
                      <V2Tags
                        tipos={[
                          ...new Set(item.links.map((link) => link.tipo)),
                        ]}
                      />
                    </td>
                  </>
                )}
                <td>{item.perfil || "-"}</td>
                <td>{item.local || "-"}</td>
                <td>{item.horasTrabalhadas || "-"}</td>
                <td>V{item.version}</td>
                <td>{item.inicio.slice(0, 4)}</td>
                <td>
                  {v2Date(item.inicio)} –{" "}
                  {item.fim ? v2Date(item.fim) : "Atual"}
                </td>
                <td>
                  <V2RecordStatus record={item} />
                </td>
                <td>{actions(item)}</td>
              </tr>
            ))}
            {!visible.length && (
              <tr>
                <td colSpan={commissioned ? 11 : 9} className="v2-empty">
                  Nenhuma exceção cadastrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <nav
        className="tv-journey-history-pager v2-exceptions-pager"
        aria-label={"Paginação das exceções de " + v2TableDisplayId(parent)}
      >
        <button
          type="button"
          aria-label="Primeira página"
          disabled={currentPage === 0}
          onClick={() => setPage(0)}
        >
          <i className="pi pi-angle-double-left" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Página anterior"
          disabled={currentPage === 0}
          onClick={() => setPage(currentPage - 1)}
        >
          <i className="pi pi-angle-left" aria-hidden="true" />
        </button>
        <span aria-current="page">{currentPage + 1}</span>
        <button
          type="button"
          aria-label="Próxima página"
          disabled={currentPage === pages - 1}
          onClick={() => setPage(currentPage + 1)}
        >
          <i className="pi pi-angle-right" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Última página"
          disabled={currentPage === pages - 1}
          onClick={() => setPage(pages - 1)}
        >
          <i className="pi pi-angle-double-right" aria-hidden="true" />
        </button>
        <label>
          <span className="v2-pager-sr">Itens por página</span>
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(0);
            }}
          >
            {[10, 20, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </nav>
    </section>
  );
}
export function V2CloseExceptionModal({
  record,
  records,
  onClose,
  onSaved,
}: {
  record: V2Record;
  records: V2Record[];
  onClose: () => void;
  onSaved: (records: V2Record[]) => void;
}) {
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const parent = records.find((item) => item.id === record.parentId);
  const usage = v2ExceptionUsage(record);
  return (
    <div className="v2-exception-backdrop">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="v2-close-title"
        className="v2-panel v2-close-dialog"
        onSubmit={(e) => {
          e.preventDefault();
          const result = v2CloseException(records, record.id, date, reason);
          if (!result.ok) {
            setError(result.message);
            return;
          }
          try {
            v2Persist(result.records);
            onSaved(result.records);
          } catch {
            setError("Não foi possível salvar o encerramento.");
          }
        }}
      >
        <h2 id="v2-close-title">Encerrar Tabela de Exceção</h2>
        <dl className="v2-parent-summary">
          {[
            ["Tabela de referência", parent ? v2TableDisplayId(parent) : "—"],
            ["ID da Exceção", v2TableDisplayId(record)],
            ["Perfil Profissional", record.perfil || "Todos"],
            ["Local de Lotação", record.local || "Todos"],
            ["Horas Trabalhadas", record.horasTrabalhadas || "Todas"],
            [
              "Vigência atual",
              v2Date(record.inicio) +
                " – " +
                (record.fim ? v2Date(record.fim) : "Atual"),
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <label>
          <span>
            Data de Encerramento{" "}
            <span className="v2-required" aria-hidden="true">
              *
            </span>
          </span>
          <input
            required
            type="date"
            min={record.inicio}
            max={record.fim || parent?.fim}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          <span>
            Justificativa{" "}
            <span className="v2-required" aria-hidden="true">
              *
            </span>
          </span>
          <textarea
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <p className="v2-note">
          O encerramento desta exceção não afetará a tabela de vencimentos
          principal nem as demais exceções vinculadas a ela.
        </p>
        {usage && (
          <p role="alert" className="v2-error">
            {usage}
          </p>
        )}
        {error && (
          <p role="alert" className="v2-error">
            {error}
          </p>
        )}
        <div className="v2-footer">
          <button
            type="button"
            className="v2-button-secondary"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="v2-button-primary"
            disabled={Boolean(usage) || !date || !reason.trim()}
          >
            Confirmar Encerramento
          </button>
        </div>
      </form>
    </div>
  );
}
