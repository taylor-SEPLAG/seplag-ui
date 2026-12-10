import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCheck } from "lucide-react";
import { Paginator } from "primereact/paginator";
import { BotaoSeplag } from "@componentes/Botao";
import {
  TIPOS_NOTIFICACAO,
  filtrarNotificacoes,
  filtrosNotificacoesVazios,
  type Notificacao,
} from "./notificationModel";
import type { useNotificacoes } from "./useNotificacoes";
import "./notificacoes.css";

type Caixa = ReturnType<typeof useNotificacoes>;
type Props = { caixa: Caixa; abrir: (item: Notificacao) => void };
const dataHora = (data: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Cuiaba",
  }).format(new Date(data));
function Vazio({
  caixa,
  filtrada = false,
}: {
  caixa: Caixa;
  filtrada?: boolean;
}) {
  return (
    <div className="sc-notificacoes-vazio" role="status">
      <i className="pi pi-bell" aria-hidden="true" />
      <p>
        {!caixa.itens.length
          ? "Você ainda não possui notificações. As movimentações das suas solicitações serão exibidas aqui."
          : filtrada
            ? "Nenhuma notificação encontrada para os filtros selecionados."
            : "Tudo em dia! Você não possui notificações não lidas."}
      </p>
    </div>
  );
}
function Icone({ item }: { item: Notificacao }) {
  const tipo = TIPOS_NOTIFICACAO[item.tipo];
  return (
    <span className={`sc-notificacao-icone sc-notificacao-icone--${tipo.cor}`}>
      <i className={tipo.icone} aria-hidden="true" />
    </span>
  );
}
function Abas({
  aba,
  selecionar,
  caixa,
  compacta = false,
}: {
  aba: string;
  selecionar: (valor: string) => void;
  caixa: Caixa;
  compacta?: boolean;
}) {
  const abas = [
    { valor: "todas", texto: "Todas", total: caixa.itens.length },
    { valor: "nao-lidas", texto: "Não lidas", total: caixa.naoLidas },
    ...(!compacta
      ? [
          {
            valor: "lidas",
            texto: "Lidas",
            total: caixa.itens.length - caixa.naoLidas,
          },
        ]
      : []),
  ];
  return (
    <div
      className="sc-notificacoes-abas"
      role="group"
      aria-label="Filtrar por leitura"
    >
      {abas.map((item) => (
        <button
          key={item.valor}
          type="button"
          aria-pressed={aba === item.valor}
          onClick={() => selecionar(item.valor)}
        >
          {item.texto} <span>{item.total}</span>
        </button>
      ))}
    </div>
  );
}
export function SinoNotificacoes({ caixa, abrir }: Props) {
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState("todas");
  const raiz = useRef<HTMLDivElement>(null);
  const sino = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        sino.current?.focus();
      }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", escape);
    };
  }, [aberto]);
  const itens = filtrarNotificacoes(
    caixa.itens,
    caixa.lidas,
    aba,
    filtrosNotificacoesVazios,
  ).slice(0, 5);
  return (
    <div className="sc-sino" ref={raiz}>
      <button
        ref={sino}
        className="sc-sino-botao"
        type="button"
        title="Notificações"
        aria-label={`Notificações: ${caixa.naoLidas} não lidas`}
        aria-expanded={aberto}
        aria-controls="sc-notificacoes-dropdown"
        onClick={() => setAberto(!aberto)}
      >
        <i className="pi pi-bell" aria-hidden="true" />
        {caixa.naoLidas > 0 && (
          <span className="sc-sino-contador">
            {caixa.naoLidas > 99 ? "99+" : caixa.naoLidas}
          </span>
        )}
      </button>
      {aberto && (
        <section
          id="sc-notificacoes-dropdown"
          className="sc-notificacoes-dropdown"
          aria-label="Notificações recentes"
        >
          <header>
            <div>
              <h2>Notificações</h2>
              <span>{caixa.naoLidas} não lidas</span>
            </div>
            <button
              className="sc-notificacoes-texto"
              type="button"
              disabled={!caixa.naoLidas}
              onClick={caixa.marcarTodas}
            >
              Marcar todas como lidas
            </button>
          </header>
          <Abas aba={aba} selecionar={setAba} caixa={caixa} compacta />
          {caixa.erro && <p role="alert">{caixa.erro}</p>}
          <div className="sc-notificacoes-dropdown-lista">
            {itens.length ? (
              <ul>
                {itens.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`sc-notificacao-resumo${caixa.lidas.includes(item.id) ? "" : " sc-notificacao--nao-lida"}`}
                      onClick={() => {
                        abrir(item);
                        setAberto(false);
                      }}
                    >
                      <Icone item={item} />
                      <span>
                        <strong>{TIPOS_NOTIFICACAO[item.tipo].titulo}</strong>
                        <span className="sc-notificacao-protocolo">
                          {item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}
                        </span>
                        <span className="sc-notificacao-descricao">
                          {item.descricao}
                        </span>
                        <time dateTime={item.data}>{dataHora(item.data)}</time>
                      </span>
                      {!caixa.lidas.includes(item.id) && (
                        <span
                          className="sc-notificacao-ponto"
                          aria-label="Não lida"
                        />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Vazio caixa={caixa} />
            )}
          </div>
          <footer>
            <Link
              to="/prototipos/siconform/notificacoes"
              onClick={() => setAberto(false)}
            >
              Ver todas as notificações{" "}
              <i className="pi pi-arrow-right" aria-hidden="true" />
            </Link>
          </footer>
        </section>
      )}
    </div>
  );
}
export function CentralNotificacoes({ caixa, abrir }: Props) {
  const [aba, setAba] = useState("todas");
  const [filtros, setFiltros] = useState(filtrosNotificacoesVazios);
  const [primeira, setPrimeira] = useState(0);
  const [tamanho, setTamanho] = useState(10);
  const itens = filtrarNotificacoes(caixa.itens, caixa.lidas, aba, filtros);
  const inicio = Math.min(
    primeira,
    Math.max(0, Math.ceil(itens.length / tamanho) - 1) * tamanho,
  );
  const alterar = (nome: keyof typeof filtros, valor: string) => {
    setFiltros({ ...filtros, [nome]: valor });
    setPrimeira(0);
  };
  const filtrosAtivos = Object.values(filtros).some(Boolean);
  return (
    <section
      className="sc-central-notificacoes"
      aria-label="Central de Notificações"
    >
      <header className="sc-notificacoes-cabecalho">
        <div>
          <h1>Central de Notificações</h1>
          <p>
            Consulte e acompanhe as movimentações das solicitações de ajustes da
            folha de pagamento.
          </p>
        </div>
        <BotaoSeplag
          label="Marcar todas como lidas"
          icon={
            <CheckCheck
              size={18}
              className="p-button-icon p-button-icon-left"
              aria-hidden="true"
            />
          }
          disabled={!caixa.naoLidas}
          onClick={caixa.marcarTodas}
        />
      </header>
      {caixa.erro && <p role="alert">{caixa.erro}</p>}
      <Abas
        aba={aba}
        selecionar={(valor) => {
          setAba(valor);
          setPrimeira(0);
        }}
        caixa={caixa}
      />
      <div className="sc-notificacoes-filtros">
        <label>
          Buscar notificação
          <input
            type="search"
            placeholder="Protocolo, título ou descrição"
            value={filtros.busca}
            onChange={(e) => alterar("busca", e.target.value)}
          />
        </label>
        <label>
          Tipo de movimentação
          <select
            value={filtros.tipo}
            onChange={(e) => alterar("tipo", e.target.value)}
          >
            <option value="">Todos</option>
            {Object.entries(TIPOS_NOTIFICACAO).map(([valor, tipo]) => (
              <option key={valor} value={valor}>
                {tipo.titulo}
              </option>
            ))}
          </select>
        </label>
        <label>
          Período inicial
          <input
            type="date"
            value={filtros.inicio}
            max={filtros.fim || undefined}
            onChange={(e) => alterar("inicio", e.target.value)}
          />
        </label>
        <label>
          Período final
          <input
            type="date"
            value={filtros.fim}
            min={filtros.inicio || undefined}
            onChange={(e) => alterar("fim", e.target.value)}
          />
        </label>
        <BotaoSeplag
          label="Limpar filtros"
          icon="pi pi-refresh"
          onClick={() => {
            setFiltros(filtrosNotificacoesVazios);
            setPrimeira(0);
          }}
        />
      </div>
      {itens.length ? (
        <ul className="sc-notificacoes-lista">
          {itens.slice(inicio, inicio + tamanho).map((item) => (
            <li
              key={item.id}
              className={`sc-notificacao${caixa.lidas.includes(item.id) ? "" : " sc-notificacao--nao-lida"}`}
            >
              <Icone item={item} />
              <div className="sc-notificacao-conteudo">
                <div className="sc-notificacao-titulo">
                  <h2>{TIPOS_NOTIFICACAO[item.tipo].titulo}</h2>
                  {!caixa.lidas.includes(item.id) && (
                    <span
                      className="sc-notificacao-ponto"
                      aria-label="Não lida"
                    />
                  )}
                </div>
                <button
                  type="button"
                  className="sc-notificacoes-texto"
                  onClick={() => abrir(item)}
                >
                  {item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}
                </button>
                <p>{item.descricao}</p>
                <div className="sc-notificacao-meta">
                  <span>Origem: {item.origem}</span>
                  <time dateTime={item.data}>{dataHora(item.data)}</time>
                </div>
              </div>
              <div className="sc-notificacao-acoes">
                <BotaoSeplag
                  icon="pi pi-eye"
                  tooltip="Visualizar solicitação"
                  aria-label={`Visualizar ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                  onClick={() => abrir(item)}
                />
                <BotaoSeplag
                  icon={
                    caixa.lidas.includes(item.id)
                      ? "pi pi-envelope"
                      : "pi pi-check"
                  }
                  tooltip={
                    caixa.lidas.includes(item.id)
                      ? "Marcar como não lida"
                      : "Marcar como lida"
                  }
                  aria-label={`${caixa.lidas.includes(item.id) ? "Marcar como não lida" : "Marcar como lida"} ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                  outlined
                  onClick={() =>
                    caixa.marcar(item.id, !caixa.lidas.includes(item.id))
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Vazio caixa={caixa} filtrada={filtrosAtivos || aba === "lidas"} />
      )}
      <Paginator
        first={inicio}
        rows={tamanho}
        totalRecords={itens.length}
        rowsPerPageOptions={[10, 20, 50]}
        onPageChange={(e) => {
          setPrimeira(e.first);
          setTamanho(e.rows);
        }}
      />
    </section>
  );
}
