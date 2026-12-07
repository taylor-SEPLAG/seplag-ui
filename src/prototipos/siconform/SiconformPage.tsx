import corujaSiconform from "./coruja-siconform.png";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { PainelGerencial } from "./PainelGerencial";
import { Paginator } from "primereact/paginator";
import { BotaoSeplag, BotaoVoltarSeplag } from "@componentes/Botao";
import { BreadcrumbSeplag } from "@componentes/Breadcrumb";
import { ModalSeplag } from "@componentes/Modal";
import { PrototypeSystemPage } from "../PrototiposPage";
import { SecaoProcessamentoFolha } from "../folhaPagamento/SecaoProcessamentoFolha";
import {
  ACOES,
  PRIORIDADES,
  normalizarPrioridade,
  USUARIO_SICONFORM_LOGADO,
  AREAS,
  SITUACOES,
  acoesPermitidas,
  carregar,
  criar,
  encerrado,
  movimentar,
  salvar,
  vazio,
  type Acao,
  type Anexo,
  type Area,
  type Chamado,
  type DadosChamado,
} from "./model";
import "./siconform.css";

const formularioInicial = (): DadosChamado => ({
  ...vazio(),
  solicitante: USUARIO_SICONFORM_LOGADO.nome,
});

const menu = [
  {
    label: "Painel gerencial",
    icon: "pi pi-chart-bar",
    to: "/prototipos/siconform",
    visibleOnMenu: true,
    visibleOnRouter: true,
  },
  {
    label: "Solicitações da Conformidade",
    icon: "pi pi-comments",
    to: "/prototipos/siconform/chamados",
    visibleOnMenu: true,
    visibleOnRouter: true,
  },
];
const dataHora = (valor: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Cuiaba",
  }).format(new Date(valor));
function nomeFolhaNaGrid(item: Chamado) {
  const [mes, ano] = item.competencia.split("/");
  const meses = [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
  ];
  const partes = item.nomeFolha.split(/\s+[\u2014\u2013-]\s+/);
  const sufixo = partes.at(-1)?.trim().toLocaleLowerCase("pt-BR");
  if (
    partes.length > 1 &&
    (sufixo === item.competencia ||
      sufixo === `${meses[Number(mes) - 1]}/${ano}`)
  ) {
    return partes.slice(0, -1).join(" \u2014 ");
  }
  return item.nomeFolha;
}

function Campo({
  titulo,
  obrigatorio,
  children,
  amplo = false,
}: {
  titulo: string;
  obrigatorio?: boolean;
  children: ReactNode;
  amplo?: boolean;
}) {
  return (
    <label className={`sc-campo${amplo ? " sc-amplo" : ""}`}>
      <span>
        {titulo}
        {obrigatorio && <span className="sc-obrigatorio"> *</span>}
      </span>
      {children}
    </label>
  );
}
function Situacao({ chamado }: { chamado: Chamado }) {
  const classe =
    chamado.situacao === "Concluido"
      ? "sucesso"
      : chamado.situacao === "Cancelado"
        ? "neutro"
        : chamado.situacao === "Aguardando Setorial"
          ? "alerta"
          : "azul";
  return <span className={`sc-tag sc-tag--${classe}`}>{chamado.situacao}</span>;
}
function PrioridadeTag({ valor }: { valor: string }) {
  const prioridade = normalizarPrioridade(valor);
  return (
    <span
      className={`sc-tag sc-tag-prioridade--${prioridade.toLowerCase().replace("é", "e")}`}
    >
      {prioridade}
    </span>
  );
}
function LinhaDoTempo({ chamado }: { chamado: Chamado }) {
  return (
    <ol className="sc-historico">
      {[...chamado.historico]
        .sort((a, b) => a.data.localeCompare(b.data))
        .map((item) => (
          <li key={item.id}>
            <div className="sc-historico-topo">
              <strong>
                {item.acao
                  .replace("Chamado aberto", "Solicitação aberta")
                  .replace("Concluir chamado", "Concluir solicitação")
                  .replace("Cancelar chamado", "Cancelar solicitação")}
              </strong>
              <time dateTime={item.data}>{dataHora(item.data)}</time>
            </div>
            <span>
              {item.autor} · {item.area}
            </span>
            <p>{item.mensagem}</p>
            <Arquivos arquivos={item.anexos} />
          </li>
        ))}
    </ol>
  );
}

function Pareceres({ chamado }: { chamado: Chamado }) {
  const areas: Area[] =
    chamado.situacao === "Aguardando Setorial"
      ? ["Setorial"]
      : ["Encaminhado a Folha", "Em Atendimento", "Concluido"].includes(
            chamado.situacao,
          )
        ? [
            "Conformidade",
            ...(["Em Atendimento", "Concluido"].includes(chamado.situacao)
              ? ["Folha de Pagamento" as Area]
              : []),
          ]
        : [];
  return (
    <>
      {areas.map((area) => {
        const parecer = [...chamado.historico]
          .filter(
            (item) =>
              item.area === area &&
              !["Solicitação aberta", "Chamado aberto"].includes(item.acao) &&
              item.mensagem.trim(),
          )
          .sort((a, b) => b.data.localeCompare(a.data))[0];
        return (
          <SecaoProcessamentoFolha
            key={area}
            titulo={`Parecer da ${area}`}
            icone="pi pi-file-edit"
          >
            {parecer ? (
              <div className="sc-parecer">
                <div className="sc-historico-topo">
                  <strong>{parecer.autor}</strong>
                  <time dateTime={parecer.data}>{dataHora(parecer.data)}</time>
                </div>
                <p>{parecer.mensagem}</p>
                <Arquivos arquivos={parecer.anexos} />
              </div>
            ) : (
              <p>Nenhum parecer registrado pela {area}.</p>
            )}
          </SecaoProcessamentoFolha>
        );
      })}
    </>
  );
}

function Arquivos({
  arquivos,
  remover,
}: {
  arquivos: Anexo[];
  remover?: (indice: number) => void;
}) {
  return (
    <ul className="sc-arquivos">
      {arquivos.map((arquivo, indice) => (
        <li key={`${arquivo.nome}-${indice}`}>
          <a href={arquivo.dados} download={arquivo.nome}>
            <i className="pi pi-paperclip" aria-hidden="true" />
            {arquivo.nome}
          </a>
          <span>{Math.ceil(arquivo.tamanho / 1024)} KB</span>
          {remover && (
            <button
              type="button"
              aria-label={`Remover ${arquivo.nome}`}
              onClick={() => remover(indice)}
            >
              <i className="pi pi-times" aria-hidden="true" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function SiconformPage({ painel = false }: { painel?: boolean } = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [parametros] = useSearchParams();
  const [inicial] = useState(carregar);
  const [chamados, setChamados] = useState(inicial.chamados);
  const [area, setArea] = useState<Area>(() => {
    try {
      const salva = sessionStorage.getItem("sigep.siconform.area") as Area;
      return AREAS.includes(salva) ? salva : "Setorial";
    } catch {
      return "Setorial";
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("sigep.siconform.area", area);
    } catch {
      /* A seleção continua disponível sem armazenamento de sessão. */
    }
  }, [area]);
  const [tela, setTela] = useState<"lista" | "novo" | "detalhe">("lista");
  const [id, setId] = useState<string>();
  const [historicoId, setHistoricoId] = useState<string>();
  const registroHistorico = chamados.find((item) => item.id === historicoId);
  useEffect(() => {
    setTela("lista");
    setId(undefined);
  }, [location.key]);
  const [form, setForm] = useState<DadosChamado>(formularioInicial);
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState(parametros.get("situacao") ?? "");
  const [responsavel, setResponsavel] = useState(
    parametros.get("responsavel") ?? "",
  );
  const [soAndamento, setSoAndamento] = useState(
    parametros.get("andamento") === "1",
  );
  const [minhaArea, setMinhaArea] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(10);
  const [feedback, setFeedback] = useState("");
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [acao, setAcao] = useState<Acao | "">("");
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [lendo, setLendo] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const chamado = chamados.find((item) => item.id === id);
  const podeGravar = !inicial.erro && !lendo;
  const gravar = (lista: Chamado[]) => {
    if (inicial.erro) {
      setErro(inicial.erro);
      return false;
    }
    try {
      salvar(lista);
      setChamados(lista);
      setErro("");
      return true;
    } catch {
      setErro(
        "Não foi possível salvar no navegador. Tente remover anexos ou liberar espaço. Suas informações continuam nesta tela.",
      );
      return false;
    }
  };
  const limparComposicao = () => {
    setErro("");
    setMensagem("");
    setAnexos([]);
    setAcao("");
  };
  const abrir = (item: Chamado) => {
    setId(item.id);
    setTela("detalhe");
    limparComposicao();
    setFeedback("");
  };
  const voltar = () => {
    if (
      (tela === "novo" &&
        (Object.entries(form).some(
          ([chave, valor]) =>
            valor !== formularioInicial()[chave as keyof DadosChamado],
        ) ||
          anexos.length)) ||
      mensagem.trim() ||
      anexos.length
    )
      setConfirmarSaida(true);
    else {
      if (painel) navigate("/prototipos/siconform/chamados");
      setTela("lista");
      limparComposicao();
    }
  };
  const campo = <K extends keyof DadosChamado>(
    nome: K,
    valor: DadosChamado[K],
  ) => setForm((atual) => ({ ...atual, [nome]: valor }));
  const anexar = async (files: FileList | null) => {
    if (!files?.length) return;
    const novos = [...files];
    if (
      anexos.length + novos.length > 3 ||
      novos.some((f) => f.size > 2 * 1024 * 1024)
    ) {
      setErro("Anexe até 3 arquivos, com no máximo 2 MB cada.");
      return;
    }
    if (
      novos.some((f) => !/\.(pdf|png|jpe?g|xlsx?|csv|txt|docx?)$/i.test(f.name))
    ) {
      setErro(
        "Utilize arquivos PDF, imagens PNG/JPG, planilhas ou documentos de texto.",
      );
      return;
    }
    setLendo(true);
    try {
      const arquivos = await Promise.all(
        novos.map(
          (file) =>
            new Promise<Anexo>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  nome: file.name,
                  tamanho: file.size,
                  dados: String(reader.result),
                });
              reader.onerror = reject;
              reader.readAsDataURL(file);
            }),
        ),
      );
      setAnexos((atuais) => [...atuais, ...arquivos]);
      setErro("");
    } catch {
      setErro("Não foi possível ler o arquivo. Tente anexá-lo novamente.");
    } finally {
      setLendo(false);
    }
  };
  const upload = (
    <div className="sc-upload">
      <label>
        <i className="pi pi-paperclip" aria-hidden="true" /> Adicionar anexos
        <input
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.xls,.xlsx,.csv,.txt,.doc,.docx"
          disabled={lendo}
          onChange={(e) => {
            void anexar(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <small>Até 3 arquivos de 2 MB cada.</small>
      {lendo && <span role="status">Carregando arquivos…</span>}
      <Arquivos
        arquivos={anexos}
        remover={(indice) =>
          setAnexos((atuais) => atuais.filter((_, i) => i !== indice))
        }
      />
    </div>
  );
  const criarChamado = (e: FormEvent) => {
    e.preventDefault();
    try {
      const novo = criar(
        { ...form, solicitante: USUARIO_SICONFORM_LOGADO.nome },
        chamados,
        area,
        undefined,
        anexos,
      );
      if (gravar([novo, ...chamados])) {
        setForm(formularioInicial());
        setAnexos([]);
        setId(novo.id);
        setTela("detalhe");
        setFeedback(
          `Solicitação ${novo.protocolo} enviada para a Conformidade.`,
        );
      }
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível abrir a solicitação.",
      );
    }
  };
  const registrar = (e: FormEvent) => {
    e.preventDefault();
    if (!chamado) return;
    try {
      const atualizado = movimentar(
        chamado,
        area,
        USUARIO_SICONFORM_LOGADO.nome,
        mensagem,
        acao || undefined,
        anexos,
      );
      if (
        gravar(
          chamados.map((item) =>
            item.id === atualizado.id ? atualizado : item,
          ),
        )
      ) {
        limparComposicao();
        setFeedback(
          acao
            ? `${ACOES[acao].rotulo}: movimentação registrada.`
            : "Mensagem registrada no histórico.",
        );
      }
    } catch (e) {
      setErro(
        e instanceof Error
          ? e.message
          : "Não foi possível registrar a interação.",
      );
    }
  };
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = chamados
    .filter((item) => !soAndamento || !encerrado(item))
    .filter(
      (item) =>
        (!termo ||
          [
            item.protocolo,
            item.assunto,
            item.orgao,
            item.solicitante,
            item.numeroFolha,
            item.nomeFolha,
            item.cpf,
            item.matricula,
            item.grupoEleitos,
            item.competencia,
          ].some((v) => v?.toLocaleLowerCase("pt-BR").includes(termo))) &&
        (!situacao || item.situacao === situacao) &&
        (!responsavel || item.responsavel === responsavel) &&
        (!minhaArea || (!encerrado(item) && item.responsavel === area)),
    )
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const primeira =
    Math.min(pagina, Math.max(0, Math.ceil(filtrados.length / tamanho) - 1)) *
    tamanho;
  return (
    <PrototypeSystemPage
      nomeSistema="SICONFORM"
      nomeApresentacao={USUARIO_SICONFORM_LOGADO.nome}
      avatarSrc={corujaSiconform}
      ambienteSistema="Protótipo"
      menuItems={menu}
      topbarContextControl={
        <div className="sc-topbar-area">
          <Campo titulo="Área de atuação">
            <select
              value={area}
              onChange={(e) => {
                setArea(e.target.value as Area);
                setAcao("");
                setPagina(0);
                setErro("");
              }}
              disabled={tela === "novo"}
            >
              {AREAS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Campo>
        </div>
      }
    >
      <main className={`sc-portal${!painel ? " sc-portal--solicitacoes" : ""}`}>
        <BreadcrumbSeplag
          divided
          homeTo="/"
          items={[
            { label: "SICONFORM", to: "/prototipos/siconform" },
            {
              label:
                tela === "novo"
                  ? "Nova solicitação"
                  : tela === "detalhe"
                    ? (chamado?.protocolo ?? "Solicitação")
                    : painel
                      ? "Painel gerencial"
                      : "Solicitações da Conformidade",
            },
          ]}
        />
        {painel && tela === "lista" && (
          <>
            <header className="sc-cabecalho">
              <div className="sc-titulo">
                <span className="sc-icone">
                  <i className="pi pi-comments" aria-hidden="true" />
                </span>
                <div>
                  <h1>SICONFORM</h1>
                  <p>Portal de solicitações da Conformidade</p>
                </div>
              </div>
            </header>
            <div className="sc-fluxo" aria-label="Fluxo de atendimento">
              <span>
                <i className="pi pi-building" aria-hidden="true" /> Setorial
              </span>
              <i className="pi pi-arrow-right" aria-hidden="true" />
              <span>
                <i className="pi pi-check-square" aria-hidden="true" />{" "}
                Conformidade
              </span>
              <i className="pi pi-arrow-right" aria-hidden="true" />
              <span>
                <i className="pi pi-wallet" aria-hidden="true" /> Folha de
                Pagamento
              </span>
              <small>Abertura, análise e atendimento em um só lugar.</small>
            </div>
          </>
        )}
        {(erro || inicial.erro) && (
          <div className="sc-aviso sc-aviso--erro" role="alert">
            <i className="pi pi-exclamation-circle" aria-hidden="true" />
            {erro || inicial.erro}
          </div>
        )}
        {feedback && (
          <div className="sc-aviso sc-aviso--sucesso" role="status">
            <i className="pi pi-check-circle" aria-hidden="true" />
            {feedback}
          </div>
        )}
        {tela === "lista" && painel && (
          <PainelGerencial
            chamados={chamados}
            area={area}
            abrir={abrir}
            historico={(item) => setHistoricoId(item.id)}
            podeGravar={podeGravar}
            novo={() => {
              setForm(formularioInicial());
              limparComposicao();
              setFeedback("");
              setTela("novo");
            }}
          />
        )}
        {tela === "lista" && !painel && (
          <>
            <div className="sc-resumos">
              {[
                {
                  rotulo: "Total de solicitações",
                  valor: chamados.length,
                  icone: "pi pi-comments",
                },
                {
                  rotulo: "Em andamento",
                  valor: chamados.filter((c) => !encerrado(c)).length,
                  icone: "pi pi-clock",
                },
                {
                  rotulo: "Na minha área",
                  valor: chamados.filter(
                    (c) => !encerrado(c) && c.responsavel === area,
                  ).length,
                  icone: "pi pi-inbox",
                },
                {
                  rotulo: "Concluídas",
                  valor: chamados.filter((c) => c.situacao === "Concluido")
                    .length,
                  icone: "pi pi-check-circle",
                },
              ].map((item) => (
                <div className="sc-resumo" key={item.rotulo}>
                  <i className={item.icone} aria-hidden="true" />
                  <div>
                    <span>{item.rotulo}</span>
                    <strong>{item.valor}</strong>
                  </div>
                </div>
              ))}
            </div>
            <section className="sc-painel">
              <div className="sc-toolbar">
                <div>
                  <h2>Solicitações</h2>
                  <p>
                    Abra solicitações de ajustes da folha de pagamento e
                    acompanhe os retornos das áreas responsáveis.
                  </p>
                </div>
                {(area === "Setorial" || area === "Conformidade") && (
                  <BotaoSeplag
                    label="Nova solicitação"
                    icon="pi pi-plus"
                    disabled={!podeGravar}
                    onClick={() => {
                      setForm(formularioInicial());
                      limparComposicao();
                      setFeedback("");
                      setTela("novo");
                    }}
                  />
                )}
              </div>
              <div className="sc-filtros">
                <Campo titulo="Buscar solicitação">
                  <input
                    placeholder="Protocolo, assunto, folha, CPF ou grupo de eleitos"
                    value={busca}
                    onChange={(e) => {
                      setBusca(e.target.value);
                      setPagina(0);
                    }}
                  />
                </Campo>
                <Campo titulo="Situação">
                  <select
                    value={situacao}
                    onChange={(e) => {
                      setSituacao(e.target.value);
                      setPagina(0);
                    }}
                  >
                    <option value="">Todas</option>
                    {SITUACOES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Campo>
                <Campo titulo="Área responsável">
                  <select
                    value={responsavel}
                    onChange={(e) => {
                      setResponsavel(e.target.value);
                      setPagina(0);
                    }}
                  >
                    <option value="">Todas</option>
                    {AREAS.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </Campo>
                <BotaoSeplag
                  label="Limpar filtro"
                  icon="pi pi-refresh"
                  onClick={() => {
                    setBusca("");
                    setSituacao("");
                    setResponsavel("");
                    setMinhaArea(false);
                    setSoAndamento(false);
                    setPagina(0);
                  }}
                />
              </div>
              <div className="sc-lista-topo">
                {soAndamento && (
                  <span className="sc-tag sc-tag--azul">Em andamento</span>
                )}
                <label className="sc-check">
                  <input
                    type="checkbox"
                    checked={minhaArea}
                    onChange={(e) => {
                      setMinhaArea(e.target.checked);
                      setPagina(0);
                    }}
                  />
                  Pendentes na minha área
                </label>
                <span>{filtrados.length} solicitações</span>
              </div>
              <div className="sc-tabela-wrap">
                <table className="sc-tabela sc-tabela-solicitacoes">
                  <thead>
                    <tr>
                      <th>Solicitação</th>
                      <th>Competência</th>
                      <th>Folha</th>
                      <th>Órgão</th>
                      <th>Abrangência</th>
                      <th>Solicitante</th>
                      <th>Situação</th>
                      <th>Prioridade</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtrados
                      .slice(primeira, primeira + tamanho)
                      .map((item) => (
                        <tr key={item.id}>
                          <td>
                            <button
                              className="sc-link"
                              onClick={() => abrir(item)}
                            >
                              {item.protocolo}
                            </button>
                          </td>
                          <td>{item.competencia}</td>
                          <td
                            title={`${item.numeroFolha} — ${nomeFolhaNaGrid(item)}`}
                          >
                            {item.numeroFolha} — {nomeFolhaNaGrid(item)}
                          </td>
                          <td title={item.orgao}>{item.orgao}</td>
                          <td>
                            {item.escopo === "Toda a folha"
                              ? "Toda Folha"
                              : item.escopo}
                          </td>
                          <td title={item.solicitante}>{item.solicitante}</td>
                          <td>
                            <Situacao chamado={item} />
                          </td>
                          <td>
                            <PrioridadeTag valor={item.prioridade} />
                          </td>
                          <td>
                            <BotaoSeplag
                              icon={
                                area === "Conformidade" &&
                                item.situacao === "Aberto"
                                  ? "pi pi-clipboard"
                                  : area === "Setorial" &&
                                      item.situacao === "Aguardando Setorial"
                                    ? "pi pi-file-edit"
                                    : "pi pi-eye"
                              }
                              style={
                                area === "Conformidade" &&
                                item.situacao === "Aberto"
                                  ? {
                                      backgroundColor: "#ed6509",
                                      color: "#fff",
                                    }
                                  : area === "Setorial" &&
                                      item.situacao === "Aguardando Setorial"
                                    ? {
                                        backgroundColor: "#ed6509",
                                        color: "#fff",
                                      }
                                    : undefined
                              }
                              tooltip={
                                area === "Conformidade" &&
                                item.situacao === "Aberto"
                                  ? "Analisar Solicitação"
                                  : area === "Setorial" &&
                                      item.situacao === "Aguardando Setorial"
                                    ? "Parecer do Ajuste"
                                    : undefined
                              }
                              aria-label={`Abrir ${item.protocolo}`}
                              onClick={() => abrir(item)}
                            />
                            <BotaoSeplag
                              icon="pi pi-history"
                              style={{
                                backgroundColor: "#64748b",
                                color: "#fff",
                              }}
                              tooltip="Histórico"
                              aria-label={`Histórico ${item.protocolo}`}
                              onClick={() => setHistoricoId(item.id)}
                            />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {!filtrados.length && (
                  <div className="sc-vazio">
                    <i className="pi pi-inbox" aria-hidden="true" />
                    <h3>Nenhuma solicitação encontrada</h3>
                    <p>
                      Revise os filtros ou abra uma nova solicitação pela área
                      Setorial ou de Conformidade.
                    </p>
                  </div>
                )}
              </div>
              <Paginator
                first={primeira}
                rows={tamanho}
                totalRecords={filtrados.length}
                rowsPerPageOptions={[10, 20, 50]}
                onPageChange={(e) => {
                  setPagina(e.page);
                  setTamanho(e.rows);
                }}
              />
            </section>
          </>
        )}
        {tela === "novo" && (
          <form onSubmit={criarChamado} className="sc-formulario">
            <div className="sc-toolbar">
              <div>
                <h2>Nova solicitação</h2>
                <p>
                  Preencha os dados da solicitação e encaminhe para a
                  Conformidade.
                </p>
              </div>
              <span className="sc-nota">* Campos obrigatórios</span>
            </div>
            <SecaoProcessamentoFolha
              titulo="Identificação da solicitação"
              icone="pi pi-file-edit"
            >
              <div className="sc-grid">
                <Campo titulo="Assunto" obrigatorio amplo>
                  <input
                    required
                    maxLength={150}
                    value={form.assunto}
                    onChange={(e) => campo("assunto", e.target.value)}
                    placeholder="Resuma o que precisa ser analisado"
                  />
                </Campo>
                <Campo titulo="Tipo da solicitação" obrigatorio>
                  <select
                    required
                    value={form.tipo}
                    onChange={(e) => campo("tipo", e.target.value)}
                  >
                    {[
                      "Ajuste de folha",
                      "Divergência de valores",
                      "Orientação",
                      "Outros",
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </Campo>
                <Campo titulo="Prioridade" obrigatorio>
                  <select
                    required
                    value={form.prioridade}
                    onChange={(e) =>
                      campo(
                        "prioridade",
                        e.target.value as DadosChamado["prioridade"],
                      )
                    }
                  >
                    {PRIORIDADES.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </Campo>
                <Campo titulo="Solicitante" obrigatorio>
                  <input
                    required
                    value={form.solicitante}
                    disabled
                    readOnly
                    aria-readonly="true"
                    placeholder="Nome do responsável pela abertura"
                    maxLength={150}
                  />
                </Campo>
                <Campo titulo="Órgão/Entidade" obrigatorio>
                  <input
                    required
                    value={form.orgao}
                    onChange={(e) => campo("orgao", e.target.value)}
                    placeholder="Informe o órgão ou entidade"
                    maxLength={200}
                  />
                </Campo>
              </div>
            </SecaoProcessamentoFolha>
            <SecaoProcessamentoFolha
              titulo="Folha e abrangência"
              icone="pi pi-wallet"
              descricao="Informe manualmente a folha e os vínculos ou o grupo que precisam de análise."
            >
              <div className="sc-grid sc-grid--folha">
                <Campo titulo="Número da folha" obrigatorio>
                  <input
                    required
                    value={form.numeroFolha}
                    onChange={(e) => campo("numeroFolha", e.target.value)}
                    maxLength={30}
                    placeholder="Ex.: 1"
                  />
                </Campo>
                <Campo titulo="Nome da folha" obrigatorio>
                  <input
                    required
                    value={form.nomeFolha}
                    onChange={(e) => campo("nomeFolha", e.target.value)}
                    maxLength={200}
                    placeholder="Ex.: Folha normal"
                  />
                </Campo>
                <Campo titulo="Competência" obrigatorio>
                  <input
                    required
                    value={form.competencia}
                    onChange={(e) => campo("competencia", e.target.value)}
                    placeholder="MM/AAAA"
                    maxLength={7}
                  />
                </Campo>
              </div>
              <div className="sc-grid sc-grid--abrangencia">
                <Campo titulo="Abrangência" obrigatorio amplo>
                  <select
                    value={form.escopo}
                    onChange={(e) =>
                      campo("escopo", e.target.value as DadosChamado["escopo"])
                    }
                  >
                    {["CPF", "Grupo de eleitos", "Toda a folha"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Campo>
                {form.escopo === "CPF" && (
                  <>
                    <Campo titulo="CPF" obrigatorio>
                      <input
                        required
                        value={form.cpf}
                        onChange={(e) => campo("cpf", e.target.value)}
                        placeholder="000.000.000-00"
                        maxLength={14}
                        inputMode="numeric"
                      />
                    </Campo>
                    <Campo titulo="Matrícula">
                      <input
                        value={form.matricula}
                        onChange={(e) => campo("matricula", e.target.value)}
                        maxLength={30}
                        placeholder="Informe a matrícula, se disponível"
                      />
                    </Campo>
                    <Campo
                      titulo="Número do vínculo"
                      obrigatorio={Boolean(form.matricula.trim())}
                    >
                      <input
                        required={Boolean(form.matricula.trim())}
                        value={form.numeroVinculo}
                        onChange={(e) => campo("numeroVinculo", e.target.value)}
                        maxLength={20}
                      />
                    </Campo>
                  </>
                )}
                {form.escopo === "Grupo de eleitos" && (
                  <Campo titulo="Grupo de eleitos" obrigatorio amplo>
                    <input
                      required
                      value={form.grupoEleitos}
                      onChange={(e) => campo("grupoEleitos", e.target.value)}
                      maxLength={200}
                      placeholder="Digite o nome ou código do grupo"
                    />
                  </Campo>
                )}
              </div>
            </SecaoProcessamentoFolha>
            <SecaoProcessamentoFolha
              titulo="Descrição e evidências"
              icone="pi pi-align-left"
            >
              <Campo titulo="Descrição da solicitação" obrigatorio>
                <textarea
                  required
                  rows={6}
                  maxLength={5000}
                  value={form.descricao}
                  onChange={(e) => campo("descricao", e.target.value)}
                  placeholder="Descreva a situação, o resultado esperado e as informações necessárias à análise."
                />
              </Campo>
              <small className="sc-contador">
                {form.descricao.length}/5.000
              </small>
              {upload}
            </SecaoProcessamentoFolha>
            <footer className="sc-acoes">
              <BotaoVoltarSeplag label="Cancelar" onClick={voltar} />
              <BotaoSeplag
                type="submit"
                label="Enviar à Conformidade"
                icon="pi pi-send"
                disabled={
                  !podeGravar ||
                  (area !== "Setorial" && area !== "Conformidade")
                }
              />
            </footer>
          </form>
        )}
        {tela === "detalhe" && chamado && (
          <div className="sc-formulario">
            <div className="sc-toolbar">
              <div>
                <span className="sc-protocolo">{chamado.protocolo}</span>
                <h2>{chamado.assunto}</h2>
                <p>
                  Aberta em {dataHora(chamado.criadoEm)} por{" "}
                  {chamado.solicitante}
                </p>
              </div>
              <Situacao chamado={chamado} />
            </div>
            <SecaoProcessamentoFolha
              titulo="Dados da solicitação"
              icone="pi pi-file"
            >
              <dl className="sc-dados">
                {[
                  ["Tipo", chamado.tipo],
                  ["Prioridade", normalizarPrioridade(chamado.prioridade)],
                  ["Área responsável", chamado.responsavel],
                  ["Órgão/Entidade", chamado.orgao],
                  ["Número da folha", chamado.numeroFolha],
                  ["Nome da folha", chamado.nomeFolha],
                  ["Competência", chamado.competencia],
                  ["Abrangência", chamado.escopo],
                  ...(chamado.escopo === "CPF"
                    ? [
                        ["CPF", chamado.cpf],
                        ["Matrícula", chamado.matricula || "—"],
                        ["Número do vínculo", chamado.numeroVinculo || "—"],
                      ]
                    : chamado.escopo === "Grupo de eleitos"
                      ? [["Grupo de eleitos", chamado.grupoEleitos]]
                      : []),
                ].map(([rotulo, valor]) => (
                  <div key={rotulo}>
                    <dt>{rotulo}</dt>
                    <dd>{valor}</dd>
                  </div>
                ))}
              </dl>
              <div className="sc-descricao">
                <h3>Descrição da solicitação</h3>
                <p>{chamado.descricao}</p>
              </div>
            </SecaoProcessamentoFolha>

            <Pareceres chamado={chamado} />
            {!encerrado(chamado) &&
            (area !== "Setorial" ||
              ["Aberto", "Aguardando Setorial"].includes(chamado.situacao)) ? (
              <form onSubmit={registrar}>
                <SecaoProcessamentoFolha
                  titulo="Responder ou movimentar solicitação"
                  icone="pi pi-reply"
                  descricao={`Atuação atual: ${area}. Próxima área responsável: ${chamado.responsavel}.`}
                >
                  <div className="sc-grid">
                    <Campo titulo="Responsável pela Análise" obrigatorio>
                      <input
                        required
                        value={USUARIO_SICONFORM_LOGADO.nome}
                        disabled
                        readOnly
                        aria-readonly="true"
                        maxLength={150}
                        placeholder="Identifique o responsável pela interação"
                      />
                    </Campo>
                    <Campo titulo="Ação">
                      <select
                        value={acao}
                        onChange={(e) => setAcao(e.target.value as Acao | "")}
                      >
                        <option value="">Registrar mensagem</option>
                        {acoesPermitidas(chamado, area).map((a) => (
                          <option key={a} value={a}>
                            {ACOES[a].rotulo}
                          </option>
                        ))}
                      </select>
                    </Campo>
                    <Campo
                      titulo="Mensagem / Parecer"
                      obrigatorio={acao !== "analisar"}
                      amplo
                    >
                      <textarea
                        required={acao !== "analisar"}
                        rows={4}
                        value={mensagem}
                        onChange={(e) => setMensagem(e.target.value)}
                        maxLength={5000}
                        placeholder="Informe a análise, orientação ou complemento da solicitação."
                      />
                    </Campo>
                  </div>
                  {upload}
                  <div className="sc-acoes">
                    <BotaoSeplag
                      type="submit"
                      label={acao ? ACOES[acao].rotulo : "Registrar mensagem"}
                      icon="pi pi-send"
                      disabled={!podeGravar}
                    />
                  </div>
                </SecaoProcessamentoFolha>
              </form>
            ) : encerrado(chamado) ? (
              <div className="sc-aviso">
                <i className="pi pi-lock" aria-hidden="true" />
                Solicitação{" "}
                {chamado.situacao === "Concluido" ? "concluída" : "cancelada"}.
                O histórico permanece disponível para consulta.
              </div>
            ) : null}
            <footer className="sc-acoes sc-acoes--voltar">
              <BotaoVoltarSeplag label="Cancelar" onClick={voltar} />
            </footer>
          </div>
        )}
        <ModalSeplag
          visible={Boolean(registroHistorico)}
          titulo={`Histórico — ${registroHistorico?.protocolo ?? ""}`}
          fechar={() => setHistoricoId(undefined)}
          tamanho="min(760px, 94vw)"
          customFooter={
            <BotaoVoltarSeplag
              label="Fechar"
              onClick={() => setHistoricoId(undefined)}
            />
          }
        >
          {registroHistorico && (
            <div className="sc-historico-modal">
              <p>{registroHistorico.assunto}</p>
              <SecaoProcessamentoFolha
                titulo="Histórico e interações"
                icone="pi pi-history"
              >
                <LinhaDoTempo chamado={registroHistorico} />
              </SecaoProcessamentoFolha>
            </div>
          )}
        </ModalSeplag>
        <ModalSeplag
          visible={confirmarSaida}
          titulo="Descartar alterações?"
          fechar={() => setConfirmarSaida(false)}
          labelFechar="Continuar preenchendo"
          labelAcao="Descartar e voltar"
          iconAcao="pi pi-trash"
          tamanho="480px"
          funcAcao={() => {
            setConfirmarSaida(false);
            setForm(formularioInicial());
            limparComposicao();
            setTela("lista");
          }}
        >
          <p>As informações ainda não enviadas serão descartadas.</p>
        </ModalSeplag>
      </main>
    </PrototypeSystemPage>
  );
}
