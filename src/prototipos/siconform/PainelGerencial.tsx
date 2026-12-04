import { Link } from "react-router-dom";
import { BotaoSeplag } from "@componentes/Botao";
import {
  PRIORIDADES,
  normalizarPrioridade,
  AREAS,
  SITUACOES,
  encerrado,
  type Area,
  type Chamado,
} from "./model";

const destino = (campo: string, valor: string) =>
  `/prototipos/siconform/chamados?${campo}=${encodeURIComponent(valor)}`;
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
  abrir: (chamado: Chamado) => void;
  historico: (chamado: Chamado) => void;
  novo: () => void;
  podeGravar: boolean;
}) {
  const andamento = chamados.filter((c) => !encerrado(c));
  const recentes = [...chamados]
    .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
    .slice(0, 5);
  const cards = [
    {
      titulo: "Total de solicitações",
      valor: chamados.length,
      icone: "pi pi-comments",
      to: "/prototipos/siconform/chamados",
      texto: "Todos os registros",
    },
    {
      titulo: "Em andamento",
      valor: andamento.length,
      icone: "pi pi-clock",
      to: destino("andamento", "1"),
      texto: "Solicitações que precisam de atendimento",
    },
    {
      titulo: "Pendentes na minha área",
      valor: andamento.filter((c) => c.responsavel === area).length,
      icone: "pi pi-inbox",
      to: destino("responsavel", area) + "&andamento=1",
      texto: area,
    },
    {
      titulo: "Concluídas",
      valor: chamados.filter((c) => c.situacao === "Concluido").length,
      icone: "pi pi-check-circle",
      to: destino("situacao", "Concluido"),
      texto: "Atendimentos finalizados",
    },
  ];
  return (
    <div className="sc-painel-gerencial">
      <div className="sc-toolbar">
        <div>
          <h2>Painel gerencial</h2>
          <p>
            Acompanhe a demanda e as pendências entre Setorial, Conformidade e
            Folha de Pagamento.
          </p>
        </div>
        <div className="sc-painel-atalhos">
          <Link className="sc-link-botao" to="/prototipos/siconform/chamados">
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
      <div className="sc-resumos">
        {cards.map((card) => (
          <Link
            to={card.to}
            key={card.titulo}
            className="sc-resumo sc-resumo-link"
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
      <div className="sc-painel-colunas">
        <section className="sc-painel" aria-labelledby="sc-distribuicao">
          <div className="sc-toolbar">
            <div>
              <h2 id="sc-distribuicao">Solicitações por situação</h2>
              <p>Selecione uma situação para consultar os registros.</p>
            </div>
            <i className="pi pi-chart-bar" aria-hidden="true" />
          </div>
          <div className="sc-distribuicao">
            {SITUACOES.map((s) => {
              const total = chamados.filter((c) => c.situacao === s).length;
              return (
                <Link
                  className="sc-distribuicao-item"
                  to={destino("situacao", s)}
                  key={s}
                >
                  <span>{s}</span>
                  <div className="sc-barra">
                    <span
                      style={{
                        width: `${chamados.length ? (total / chamados.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <strong>{total}</strong>
                </Link>
              );
            })}
          </div>
        </section>
        <section className="sc-painel" aria-labelledby="sc-pendencias">
          <div className="sc-toolbar">
            <div>
              <h2 id="sc-pendencias">Pendências por área</h2>
              <p>Distribuição das solicitações em andamento.</p>
            </div>
            <i className="pi pi-users" aria-hidden="true" />
          </div>
          <div className="sc-filas">
            {AREAS.map((a) => (
              <Link
                key={a}
                to={`${destino("responsavel", a)}&andamento=1`}
                className={`sc-fila${a === area ? " sc-fila--atual" : ""}`}
              >
                <span>
                  <i
                    className={
                      a === "Setorial"
                        ? "pi pi-building"
                        : a === "Conformidade"
                          ? "pi pi-check-square"
                          : "pi pi-wallet"
                    }
                    aria-hidden="true"
                  />
                  {a}
                  {a === area && <small>Sua área</small>}
                </span>
                <strong>
                  {andamento.filter((c) => c.responsavel === a).length}
                </strong>
                <i className="pi pi-angle-right" aria-hidden="true" />
              </Link>
            ))}
          </div>
          <div className="sc-painel-prioridades">
            <h3>Prioridades em andamento</h3>
            {PRIORIDADES.map((p) => (
              <span
                key={p}
                className={`sc-tag sc-tag-prioridade--${p.toLowerCase().replace("é", "e")}`}
              >
                {p}:{" "}
                <strong>
                  {
                    andamento.filter(
                      (c) => normalizarPrioridade(c.prioridade) === p,
                    ).length
                  }
                </strong>
              </span>
            ))}
          </div>
        </section>
      </div>
      <section className="sc-painel" aria-labelledby="sc-recentes">
        <div className="sc-toolbar">
          <div>
            <h2 id="sc-recentes">Últimas movimentações</h2>
            <p>Solicitações com as atualizações mais recentes.</p>
          </div>
          <Link className="sc-link" to="/prototipos/siconform/chamados">
            Ver todos
          </Link>
        </div>
        <div className="sc-tabela-wrap">
          <table className="sc-tabela">
            <thead>
              <tr>
                <th>Protocolo / Assunto</th>
                <th>Situação</th>
                <th>Área responsável</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {recentes.map((c) => (
                <tr key={c.id}>
                  <td>
                    <button className="sc-link" onClick={() => abrir(c)}>
                      {c.protocolo}
                    </button>
                    <strong>{c.assunto}</strong>
                  </td>
                  <td>
                    <span
                      className={`sc-tag sc-tag--${c.situacao === "Concluido" ? "sucesso" : c.situacao === "Cancelado" ? "neutro" : "azul"}`}
                    >
                      {c.situacao}
                    </span>
                  </td>
                  <td>{c.responsavel}</td>
                  <td>
                    <BotaoSeplag
                      label="Abrir"
                      icon={
                        area === "Conformidade" && c.situacao === "Aberto"
                          ? "pi pi-clipboard"
                          : area === "Setorial" &&
                              c.situacao === "Aguardando Setorial"
                            ? "pi pi-file-edit"
                            : "pi pi-eye"
                      }
                      style={
                        area === "Conformidade" && c.situacao === "Aberto"
                          ? { backgroundColor: "#ed6509", color: "#fff" }
                          : area === "Setorial" &&
                              c.situacao === "Aguardando Setorial"
                            ? { backgroundColor: "#ed6509", color: "#fff" }
                            : undefined
                      }
                      tooltip={
                        area === "Conformidade" && c.situacao === "Aberto"
                          ? "Analisar Solicitação"
                          : area === "Setorial" &&
                              c.situacao === "Aguardando Setorial"
                            ? "Parecer do Ajuste"
                            : undefined
                      }
                      aria-label={`Abrir ${c.protocolo}`}
                      onClick={() => abrir(c)}
                    />
                    <BotaoSeplag
                      icon="pi pi-history"
                      style={{ backgroundColor: "#64748b", color: "#fff" }}
                      tooltip="Histórico"
                      aria-label={`Histórico ${c.protocolo}`}
                      onClick={() => historico(c)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!recentes.length && (
            <div className="sc-vazio">
              <i className="pi pi-inbox" aria-hidden="true" />
              <h3>Nenhuma solicitação registrada</h3>
              <p>
                Os atendimentos aparecerão aqui após a abertura de solicitações.
              </p>
            </div>
          )}
        </div>
      </section>
      <p className="sc-nota">
        Os indicadores consideram as solicitações salvos neste navegador e
        respeitam a área de atuação selecionada.
      </p>
    </div>
  );
}
