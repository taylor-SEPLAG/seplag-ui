import { Relatorios } from "./Relatorios";
import corujaSiconform from "./coruja-siconform.png";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { PainelGerencial } from "./PainelGerencial";
import { PaginaInicialSiconform } from "./PaginaInicialSiconform";
import { CentralNotificacoes, SinoNotificacoes } from "./Notificacoes";
import { useNotificacoes } from "./useNotificacoes";
import type { Notificacao } from "./notificationModel";
import { carregarConsultas, registrarConsulta } from "./homeModel";
import {
  atendeFiltrosGerenciais,
  filtrosDoPainel,
  filtrosGerenciaisVazios,
  type FiltrosGerenciais,
} from "./dashboardModel";
import { Paginator } from "primereact/paginator";
import { BotaoSeplag, BotaoVoltarSeplag } from "@componentes/Botao";
import { BreadcrumbSeplag } from "@componentes/Breadcrumb";
import { ModalSeplag } from "@componentes/Modal";
import { SiconformShell } from "./SiconformShell";
import { SecaoProcessamentoFolha } from "../folhaPagamento/SecaoProcessamentoFolha";
import {
  ACOES,
  definirPrioridade,
  podeAlterarSolicitacao,
  editarSolicitacao,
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

const apresentacaoAcoes = {
  mensagem: {
    icone: "pi pi-comments",
    cor: "azul",
    descricao: "Adicionar uma interação sem alterar o fluxo da solicitação.",
    label: "Mensagem",
    placeholder: "Escreva a mensagem...",
  },
  complementar: {
    icone: "pi pi-envelope",
    cor: "laranja",
    descricao: "Solicitar novas informações ao responsável.",
    label: "Solicitação de complemento",
    placeholder:
      "Informe quais informações ou documentos devem ser complementados...",
  },
  encaminhar: {
    icone: "pi pi-arrow-right",
    cor: "violeta",
    descricao: "Transferir a solicitação para a área de Folha.",
    label: "Orientação para a Folha",
    placeholder: "Informe as orientações para o encaminhamento...",
  },
  devolver: {
    icone: "pi pi-replay",
    cor: "laranja",
    descricao: "Devolver o ajuste para revisão pela Folha de Pagamento.",
    label: "Orientação para a Folha",
    placeholder: "Informe o que deve ser revisto pela Folha...",
  },
  concluir: {
    icone: "pi pi-check",
    cor: "verde",
    descricao: "Finalizar o atendimento da solicitação.",
    label: "Considerações finais",
    placeholder: "Registre as considerações finais da solicitação...",
  },
  analisar: {
    icone: "pi pi-clipboard",
    cor: "azul",
    descricao: "Iniciar a análise da solicitação pela Conformidade.",
    label: "Mensagem / Parecer",
    placeholder: "Informe uma observação, se necessário...",
  },
  responder: {
    icone: "pi pi-file-edit",
    cor: "azul",
    descricao: "Enviar as informações complementares solicitadas.",
    label: "Parecer do Ajuste",
    placeholder: "Informe as informações e os documentos complementares...",
  },
  atender: {
    icone: "pi pi-cog",
    cor: "violeta",
    descricao: "Iniciar o atendimento pela Folha de Pagamento.",
    label: "Mensagem / Parecer",
    placeholder: "Informe as orientações para o atendimento...",
  },
  validar: {
    icone: "pi pi-check-circle",
    cor: "verde",
    descricao: "Enviar o resultado à Conformidade para validação.",
    label: "Parecer da Folha",
    placeholder: "Informe o resultado do ajuste realizado...",
  },
  cancelar: {
    icone: "pi pi-times",
    cor: "vermelho",
    descricao: "Cancelar a solicitação e encerrar seu fluxo.",
    label: "Justificativa do cancelamento",
    placeholder: "Informe o motivo do cancelamento...",
  },
} as const;

const menu = [

  {
    label: "Página Inicial",
    icon: "pi pi-home",
    to: "/prototipos/siconform/inicio",
    visibleOnMenu: true,
    visibleOnRouter: true,
  },
  {
    label: "Painel gerencial",
    icon: "pi pi-chart-bar",
    to: "/prototipos/siconform",
    activeRoutes: ["/prototipos/conformidade"],
    exact: true,
    visibleOnMenu: true,
    visibleOnRouter: true,
  },
  {
    label: "Gestão de Solicitações",
    icon: "pi pi-comments",
    to: "/prototipos/siconform/chamados",
    visibleOnMenu: true,
    visibleOnRouter: true,
  },
  { label: "Gerar Relatórios", icon: "pi pi-file", to: "/prototipos/siconform/relatorios", visibleOnMenu: true, visibleOnRouter: true },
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
        ? "perigo"
        : chamado.situacao === "Aguardando Setorial"
          ? "alerta"
          : "azul";
  return <span className={`sc-tag sc-tag--${classe}`}>{chamado.situacao}</span>;
}
function PrioridadeTag({ valor }: { valor: string }) {
  const prioridade = normalizarPrioridade(valor);
  if (!prioridade)
    return <span className="sc-tag sc-tag--neutro">A definir</span>;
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
      : [
            "Encaminhado a Folha",
            "Em Atendimento",
            "Corrigido",
            "Concluido",
          ].includes(chamado.situacao)
        ? [
            "Conformidade",
            ...(["Em Atendimento", "Corrigido", "Concluido"].includes(
              chamado.situacao,
            )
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
  const [visualizando, setVisualizando] = useState<Anexo | null>(null);
  return (<>

    <ul className="sc-arquivos sc-arquivos-documentos">
      {arquivos.map((arquivo, indice) => (
        <li key={`${arquivo.nome}-${indice}`}>
          <i className="pi pi-file sc-arquivo-icone" aria-hidden="true" />
          <div className="sc-arquivo-info">
            <a href={arquivo.dados} download={arquivo.nome}>{arquivo.nome}</a>
            <small>{Math.ceil(arquivo.tamanho / 1024)} KB</small>
          </div>
          <span className="sc-arquivo-status"><i className="pi pi-check-circle" aria-hidden="true" /> Documento anexado</span>
          <button className="sc-arquivo-visualizar" type="button" title="Visualizar documento" onClick={() => setVisualizando(arquivo)} aria-label={`Visualizar ${arquivo.nome}`}><i className="pi pi-eye" aria-hidden="true" /></button>
          {remover && <button className="sc-arquivo-remover" type="button" title="Remover documento" aria-label={`Remover ${arquivo.nome}`} onClick={() => remover(indice)}><i className="pi pi-trash" aria-hidden="true" /></button>}
        </li>
      ))}
    </ul>
    <ModalSeplag visible={Boolean(visualizando)} titulo={visualizando?.nome ?? "Documento"} fechar={() => setVisualizando(null)} tamanho="min(1000px, 94vw)">
      {visualizando && (/^data:application\/pdf[;,]/i.test(visualizando.dados) ? <iframe title={visualizando.nome} src={visualizando.dados} className="sc-documento-preview" /> : /^data:image\/(png|jpeg|gif|webp)[;,]/i.test(visualizando.dados) ? <img src={visualizando.dados} alt={visualizando.nome} className="sc-documento-imagem" /> : <p>Visualização indisponível para este formato. <a href={visualizando.dados} download={visualizando.nome}>Baixar documento</a></p>)}
    </ModalSeplag></>
  );
}

export function SiconformPage({
  painel = false,
  inicio = false,
  notificacoes = false,
  relatorios = false,
}: { painel?: boolean; inicio?: boolean; notificacoes?: boolean; relatorios?: boolean } = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [parametros, setParametros] = useSearchParams();
  const [inicial] = useState(carregar);
  const [chamados, setChamados] = useState(inicial.chamados);
  useEffect(() => {
    const atualizar = (evento: StorageEvent) => {
      if (evento.key === "sigep.siconform.chamados.v1") {
        const atuais = carregar();
        if (!atuais.erro) setChamados(atuais.chamados);
      }
    };
    window.addEventListener("storage", atualizar);
    return () => window.removeEventListener("storage", atualizar);
  }, []);
  const [consultas, setConsultas] = useState(() =>
    carregarConsultas(USUARIO_SICONFORM_LOGADO.nome),
  );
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
  const caixaNotificacoes = useNotificacoes(chamados, area);
  const [id, setId] = useState<string>();
  const [somenteConsulta, setSomenteConsulta] = useState(false);
  const [editandoId, setEditandoId] = useState<string>();
  const [excluirId, setExcluirId] = useState<string>();
  const [historicoId, setHistoricoId] = useState<string>();
  const registroHistorico = chamados.find((item) => item.id === historicoId);
  useEffect(() => {
    const consultaId = new URLSearchParams(location.search).get("consulta");
    if (consultaId && chamados.some((item) => item.id === consultaId)) {
      setTela("detalhe");
      setId(consultaId);
      setSomenteConsulta(true);
    } else {
      setTela("lista");
      setId(undefined);
    }
  }, [location.key]);
  const [form, setForm] = useState<DadosChamado>(formularioInicial);
  const [destinoAbertura, setDestinoAbertura] = useState<
    "Setorial" | "Folha de Pagamento"
  >("Folha de Pagamento");
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState(parametros.get("situacao") ?? "");
  const [responsavel, setResponsavel] = useState(
    parametros.get("responsavel") ?? "",
  );
  const [soAndamento, setSoAndamento] = useState(
    parametros.get("andamento") === "1",
  );
  const [minhaArea, setMinhaArea] = useState(false);
  const [filtrosGerenciaisAbertos, setFiltrosGerenciaisAbertos] =
    useState(false);
  const [filtrosGerenciais, setFiltrosGerenciais] = useState(() =>
    ({ ...filtrosDoPainel(parametros), minhas: parametros.get("minhas") !== "0" }),
  );
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(10);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    setSituacao(query.get("situacao") ?? "");
    setResponsavel(query.get("responsavel") ?? "");
    setSoAndamento(query.get("andamento") === "1");
    setFiltrosGerenciais({ ...filtrosDoPainel(query), minhas: query.get("minhas") !== "0" });
    setPagina(0);
  }, [location.search]);
  const alterarFiltroGerencial = <K extends keyof FiltrosGerenciais>(
    nome: K,
    valor: FiltrosGerenciais[K],
  ) => {
    setFiltrosGerenciais((atuais) => ({
      ...atuais,
      [nome]: valor,
      ...(nome === "minhas" && !valor ? { incluirArea: "" } : {}),
    }));
    setPagina(0);
  };
  const [feedback, setFeedback] = useState("");
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [prioridadeAnalise, setPrioridadeAnalise] =
    useState<DadosChamado["prioridade"]>("");
  const [acao, setAcao] = useState<Acao | "">("");
  const apresentacaoAcao = apresentacaoAcoes[acao || "mensagem"];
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
    setDestinoAbertura("Folha de Pagamento");
    setErro("");
    setMensagem("");
    setAnexos([]);
    setAcao("");
  };
  const abrir = (
    item: Chamado,
    consulta = true,
    acaoInicial: Acao | "" = "",
  ) => {
    setSomenteConsulta(consulta);
    setConsultas(
      registrarConsulta(consultas, item.id, USUARIO_SICONFORM_LOGADO.nome),
    );
    setPrioridadeAnalise(item.prioridade);
    setId(item.id);
    setTela("detalhe");
    limparComposicao();
    setAcao(acaoInicial);
    setFeedback("");
  };
  const voltar = () => {
    if (
      (tela === "novo" &&
        (Object.entries(form).some(
          ([chave, valor]) =>
            valor !== formularioInicial()[chave as keyof DadosChamado],
        ) ||
          (area === "Conformidade" &&
            destinoAbertura !== "Folha de Pagamento") ||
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
    <div className="sc-upload sc-upload-opcional">
      <h3>Anexos <span>(opcional)</span></h3>
      <label className="sc-upload-area"
        onDragOver={(e) => { e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); if (!lendo) void anexar(e.dataTransfer.files); }}
      >
        <input
          type="file"
          aria-label="Escolher arquivos anexos (opcional)"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.xls,.xlsx,.csv,.txt,.doc,.docx"
          disabled={lendo}
          onChange={(e) => { void anexar(e.target.files); e.target.value = ""; }}
        />
        <span className="sc-upload-escolher"><i className="pi pi-upload" aria-hidden="true" /> Escolher arquivo</span>
        <span className="sc-upload-instrucao">Arraste e solte o arquivo aqui ou clique para selecionar</span>
        <small>Formatos aceitos: PDF, PNG, JPG, XLS, XLSX, CSV, TXT, DOC, DOCX<br />Até 3 arquivos (máx. 2 MB cada)</small>
      </label>
      {lendo && <span role="status">Carregando arquivos…</span>}
      <Arquivos arquivos={anexos} remover={(indice) => setAnexos((atuais) => atuais.filter((_, i) => i !== indice))} />
    </div>
  );
  const criarChamado = (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editandoId) {
        const atual = chamados.find((item) => item.id === editandoId);
        if (!atual) throw new Error("Solicitação não encontrada.");
        const atualizado = editarSolicitacao(
          atual,
          { ...form, solicitante: atual.solicitante },
          area,
          anexos,
        );
        if (
          gravar(
            chamados.map((item) =>
              item.id === atualizado.id ? atualizado : item,
            ),
          )
        ) {
          setEditandoId(undefined);
          setEditandoId(undefined);
          setForm(formularioInicial());
          setAnexos([]);
          setId(atualizado.id);
          setTela("detalhe");
          setFeedback("Solicitação atualizada.");
        }
        return;
      }
      const novo = criar(
        {
          ...form,
          prioridade: area === "Conformidade" ? form.prioridade : "",
          solicitante: USUARIO_SICONFORM_LOGADO.nome,
        },
        chamados,
        area,
        undefined,
        anexos,
        destinoAbertura,
      );
      if (gravar([novo, ...chamados])) {
        setEditandoId(undefined);
        setForm(formularioInicial());
        setAnexos([]);
        setId(novo.id);
        setTela("detalhe");
        setSomenteConsulta(false);
        setFeedback(
          `Solicitação ${novo.protocolo} enviada para a ${novo.responsavel}.`,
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
    if (!chamado || somenteConsulta) return;
    if (!acao && area !== chamado.responsavel) {
      setErro(
        "Somente a área responsável atual pode registrar mensagens nesta solicitação.",
      );
      return;
    }
    try {
      const atualizado = movimentar(
        area === "Conformidade"
          ? definirPrioridade(chamado, prioridadeAnalise, area)
          : chamado,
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
    .filter((item) => atendeFiltrosGerenciais(item, filtrosGerenciais))
    .filter((item) => !soAndamento || !encerrado(item))
    .filter(
      (item) =>
        (!termo ||
          [
            item.protocolo,
            item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`),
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
  const abrirNotificacao = (item: Notificacao) => {
    if (!chamados.some((chamado) => chamado.id === item.chamadoId)) {
      setErro("Esta solicitação não está mais disponível para consulta.");
      return;
    }
    caixaNotificacoes.marcar(item.id, true);
    navigate(
      `/prototipos/siconform/chamados?consulta=${encodeURIComponent(item.chamadoId)}`,
    );
  };
  return (
    <SiconformShell area={area}
      nomeSistema="SICONFORME"
      hideAppSwitcher
      nomeApresentacao={USUARIO_SICONFORM_LOGADO.nome}
      avatarSrc={corujaSiconform}
      ambienteSistema="Protótipo"
      menuItems={[
        ...menu,
        {
          label: "Notificações",
          icon: "pi pi-bell",
          to: "/prototipos/siconform/notificacoes",
          visibleOnMenu: true,
          visibleOnRouter: true,
          badge:
            caixaNotificacoes.naoLidas > 0 ? (
              <span
                className="sc-menu-notificacoes-contador"
                aria-label={`${caixaNotificacoes.naoLidas} não lidas`}
              >
                {caixaNotificacoes.naoLidas}
              </span>
            ) : undefined,
        },
      ]}
      topbarNotificationControl={
        <SinoNotificacoes caixa={caixaNotificacoes} abrir={abrirNotificacao} />
      }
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
      <main
        className={`sc-portal${inicio && tela === "lista" ? " sc-home-portal" : !painel ? " sc-portal--solicitacoes" : ""}`}
      >
        {!(inicio && tela === "lista") && (
          <BreadcrumbSeplag
            divided
            homeTo="/"
            items={[
              { label: "SICONFORME", to: "/prototipos/siconform/inicio" },
              {
                label:
                  tela === "novo"
                    ? "Nova solicitação"
                    : tela === "detalhe"
                      ? (chamado?.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`) ?? "Solicitação")
                      : inicio
                        ? "Página Inicial"
                        : relatorios ? "Gerar Relatórios" : notificacoes
                          ? "Notificações"
                          : painel
                            ? "Painel gerencial"
                            : "Solicitações da Conformidade",
              },
            ]}
          />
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
        {tela === "lista" && relatorios && <Relatorios chamados={chamados} abrir={abrir} area={area} />}
        {tela === "lista" && painel && (
          <PainelGerencial
            chamados={chamados}
            area={area}
            abrir={abrir}
            historico={(item) => setHistoricoId(item.id)}
            podeGravar={podeGravar}
            novo={() => {
              setEditandoId(undefined);
              setForm(formularioInicial());
              limparComposicao();
              setFeedback("");
              setSomenteConsulta(false);
              setTela("novo");
            }}
          />
        )}
        {tela === "lista" && inicio && (
          <PaginaInicialSiconform
            chamados={chamados}
            area={area}
            consultas={consultas}
            abrir={abrir}
            podeGravar={podeGravar}
            novo={() => {
              setEditandoId(undefined);
              setForm(formularioInicial());
              limparComposicao();
              setFeedback("");
              setSomenteConsulta(false);
              setTela("novo");
            }}
          />
        )}
        {tela === "lista" && notificacoes && (
          <CentralNotificacoes
            caixa={caixaNotificacoes}
            abrir={abrirNotificacao}
          />
        )}
        {tela === "lista" && !painel && !inicio && !notificacoes && !relatorios && (
          <>
            <section className="sc-painel">
              <div className="sc-toolbar">
                <div>
                  <h2>Solicitações de Ajustes da Folha</h2>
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
                      setEditandoId(undefined);
                      setForm(formularioInicial());
                      limparComposicao();
                      setFeedback("");
                      setSomenteConsulta(false);
                      setTela("novo");
                    }}
                  />
                )}
              </div>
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
              <div className="sc-filtros">
                <Campo titulo="Número da Solicitação">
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
                  <button
                    type="button"
                    className="sc-filtros-gerenciais-alternar"
                    aria-expanded={filtrosGerenciaisAbertos}
                    aria-controls="sc-filtros-gerenciais-campos"
                    onClick={() =>
                      setFiltrosGerenciaisAbertos((abertos) => !abertos)
                    }
                  >
                    <i
                      className={
                        filtrosGerenciaisAbertos
                          ? "pi pi-chevron-up"
                          : "pi pi-chevron-down"
                      }
                      aria-hidden="true"
                    />
                    {filtrosGerenciaisAbertos
                      ? "Recolher filtros"
                      : "Mais filtros"}
                  </button>
                <BotaoSeplag
                  className="sc-limpar-filtros"
                  label="Limpar filtros"
                  icon="pi pi-refresh"
                  onClick={() => {
                    setBusca("");
                    setSituacao("");
                    setResponsavel("");
                    setMinhaArea(false);
                    setSoAndamento(false);
                    setFiltrosGerenciais({ ...filtrosGerenciaisVazios });
                    setParametros({}, { replace: true });
                    setPagina(0);
                  }}
                />
              </div>
              <section
                className="sc-filtros-gerenciais"
                aria-labelledby="sc-filtros-gerenciais-titulo"
              >
                <div className="sc-filtros-gerenciais-titulo">
                  <h3 id="sc-filtros-gerenciais-titulo">
                    <i className="pi pi-filter" aria-hidden="true" />
                    Filtros avançados
                  </h3>
                  {Object.values(filtrosGerenciais).some(Boolean) && (
                    <span>Filtros ativos</span>
                  )}

                </div>
                <div
                  id="sc-filtros-gerenciais-campos"
                  className="sc-filtros-gerenciais-campos"
                  hidden={!filtrosGerenciaisAbertos}
                >
                  <Campo titulo="Prioridade">
                    <select
                      value={filtrosGerenciais.prioridade}
                      onChange={(e) =>
                        alterarFiltroGerencial("prioridade", e.target.value)
                      }
                    >
                      <option value="">Todas</option>
                      {PRIORIDADES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                      <option value="pendente">A definir</option>
                    </select>
                  </Campo>
                  <Campo titulo="Competência">
                    <select
                      value={filtrosGerenciais.competencia}
                      onChange={(e) =>
                        alterarFiltroGerencial("competencia", e.target.value)
                      }
                    >
                      <option value="">Todas</option>
                      {[...new Set(chamados.map((item) => item.competencia))]
                        .sort((a, b) =>
                          (b.slice(3) + b.slice(0, 2)).localeCompare(
                            a.slice(3) + a.slice(0, 2),
                          ),
                        )
                        .map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                    </select>
                  </Campo>
                  <Campo titulo="Abrangência">
                    <select
                      value={filtrosGerenciais.abrangencia}
                      onChange={(e) =>
                        alterarFiltroGerencial("abrangencia", e.target.value)
                      }
                    >
                      <option value="">Todas</option>
                      {["CPF", "Grupo de eleitos", "Toda a folha"].map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </Campo>
                  <Campo titulo="Órgão">
                    <input
                      value={filtrosGerenciais.orgao}
                      onChange={(e) =>
                        alterarFiltroGerencial("orgao", e.target.value)
                      }
                      placeholder="Órgão exato"
                    />
                  </Campo>
                  <Campo titulo="Origem">
                    <select
                      value={filtrosGerenciais.origem}
                      onChange={(e) =>
                        alterarFiltroGerencial("origem", e.target.value)
                      }
                    >
                      <option value="">Todas</option>
                      <option>Setorial</option>
                      <option>Conformidade</option>
                    </select>
                  </Campo>
                  <div className="sc-filtros-rapidos"><h4>Filtros rápidos</h4>
                  <label className="sc-check">
                    <input
                      type="checkbox"
                      checked={filtrosGerenciais.parados}
                      onChange={(e) =>
                        alterarFiltroGerencial("parados", e.target.checked)
                      }
                    />
                    Há mais de 5 dias sem movimentação
                  </label>
                  <label className="sc-check">
                    <input
                      type="checkbox"
                      checked={filtrosGerenciais.minhas}
                      onChange={(e) =>
                        alterarFiltroGerencial("minhas", e.target.checked)
                      }
                    />
                    {USUARIO_SICONFORM_LOGADO.orgao
                      ? "Minhas solicitações ou do meu órgão"
                      : "Minhas solicitações"}
                  </label>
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
                  </div>
                  {filtrosGerenciais.minhas &&
                    filtrosGerenciais.incluirArea && (
                      <p className="sc-filtros-relacionadas">
                        Inclui também os registros sob responsabilidade da área{" "}
                        {filtrosGerenciais.incluirArea}.
                      </p>
                    )}
                </div>
              </section>
              {(filtrosGerenciais.inicio ||
                filtrosGerenciais.fim ||
                filtrosGerenciais.encerradas ||
                filtrosGerenciais.solicitante ||
                filtrosGerenciais.acimaMedia) && (
                <p className="sc-filtros-relacionadas" role="status">
                  Recorte do painel:{" "}
                  {filtrosGerenciais.encerradas ? "encerradas" : "abertas"}
                  {filtrosGerenciais.inicio &&
                    ` desde ${filtrosGerenciais.inicio.split("-").reverse().join("/")}`}
                  {filtrosGerenciais.fim &&
                    ` até ${filtrosGerenciais.fim.split("-").reverse().join("/")}`}
                  {filtrosGerenciais.solicitante &&
                    ` · Solicitante: ${filtrosGerenciais.solicitante}`}
                  {filtrosGerenciais.acimaMedia &&
                    " · Acima do tempo médio de atendimento"}
                  . Use “Limpar filtro” para consultar todos os registros.
                </p>
              )}
              <div className="sc-filtros-aplicados" aria-label="Filtros aplicados">
                {[
                  { label: 'Busca', value: busca, clear: () => setBusca('') },
                  { label: 'Situação', value: situacao, clear: () => setSituacao('') },
                  { label: 'Área respons?vel', value: responsavel, clear: () => setResponsavel('') },
                  { label: 'Pendentes na minha Área', value: minhaArea ? 'Sim' : '', clear: () => setMinhaArea(false) },
                  { label: 'Em andamento', value: soAndamento ? 'Sim' : '', clear: () => setSoAndamento(false) },
                  ...Object.entries(filtrosGerenciais).filter(([, value]) => Boolean(value)).map(([key, value]) => ({
                    label: ({prioridade:'Prioridade',competencia:'Competência',abrangencia:'Abrangência',orgao:'Órgão',origem:'Origem',parados:'Sem movimentação +5 dias',minhas:'Minhas solicitações',inicio:'Desde',fim:'Até',encerradas:'Encerradas',solicitante:'Solicitante',acimaMedia:'Acima da média',incluirArea:'Incluir Área'} as Record<string,string>)[key] ?? key,
                    value: typeof value === 'boolean' ? 'Sim' : String(value),
                    clear: () => alterarFiltroGerencial(key as keyof FiltrosGerenciais, typeof value === 'boolean' ? false : ''),
                  })),
                ].filter((item) => item.value).map((item) => <button type="button" key={item.label} aria-label={`Remover filtro ${item.label}`} onClick={() => { item.clear(); setPagina(0); }}>{item.label}: {item.value} <span aria-hidden="true">×</span></button>)}
                <button type="button" className="sc-limpar-todos" onClick={() => { setBusca(''); setSituacao(''); setResponsavel(''); setMinhaArea(false); setSoAndamento(false); setFiltrosGerenciais({...filtrosGerenciaisVazios}); setParametros({}, {replace:true}); setPagina(0); }}>Limpar todos</button>
              </div>
              <div className="sc-lista-topo">
                {soAndamento && (
                  <span className="sc-tag sc-tag--azul">Em andamento</span>
                )}

                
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
                              {item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}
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
                            <div className="sc-acoes-registro">
                              <BotaoSeplag
                                icon="pi pi-eye"
                                tooltip="Visualizar solicitação"
                                aria-label={`Abrir ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                                onClick={() => abrir(item, true)}
                              />
                              {((area === "Conformidade" &&
                                ["Aberto", "Em Analise", "Corrigido"].includes(
                                  item.situacao,
                                )) ||
                                (area === "Folha de Pagamento" &&
                                  item.situacao === "Encaminhado a Folha") ||
                                (area === "Setorial" &&
                                  item.situacao === "Aguardando Setorial")) && (
                                <BotaoSeplag
                                  icon={
                                    area === "Setorial" &&
                                    item.situacao === "Aguardando Setorial"
                                      ? "pi pi-file-edit"
                                      : "pi pi-clipboard"
                                  }
                                  style={{
                                    backgroundColor: "#ed6509",
                                    color: "#fff",
                                  }}
                                  tooltip={
                                    area === "Setorial" &&
                                    item.situacao === "Aguardando Setorial"
                                      ? "Parecer do Ajuste"
                                      : "Analisar Solicitação"
                                  }
                                  aria-label={`${area === "Setorial" && item.situacao === "Aguardando Setorial" ? "Parecer do Ajuste" : "Analisar Solicitação"} ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                                  onClick={() => abrir(item, false)}
                                />
                              )}

                              {area === "Setorial" &&
                                item.situacao === "Aberto" && (
                                  <>
                                    <BotaoSeplag
                                      icon="pi pi-pencil"
                                      tooltip={
                                        podeAlterarSolicitacao(item)
                                          ? "Editar"
                                          : "Edição indisponível após o início da análise"
                                      }
                                      tooltipOptions={{ showOnDisabled: true }}
                                      aria-label={`Editar ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                                      style={{
                                        backgroundColor: "#f5ad00",
                                        color: "#fff",
                                      }}
                                      disabled={
                                        !podeGravar ||
                                        !podeAlterarSolicitacao(item)
                                      }
                                      onClick={() => {
                                        limparComposicao();
                                        setEditandoId(item.id);
                                        setForm(
                                          Object.fromEntries(
                                            Object.keys(vazio()).map((key) => [
                                              key,
                                              item[key as keyof DadosChamado],
                                            ]),
                                          ) as unknown as DadosChamado,
                                        );
                                        setAnexos(
                                          item.historico[0]?.anexos ?? [],
                                        );
                                        setSomenteConsulta(false);
                                        setTela("novo");
                                      }}
                                    />
                                    <BotaoSeplag
                                      icon="pi pi-trash"
                                      tooltip={
                                        podeAlterarSolicitacao(item)
                                          ? "Excluir"
                                          : "Exclusão indisponível após o início da análise"
                                      }
                                      tooltipOptions={{ showOnDisabled: true }}
                                      aria-label={`Excluir ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                                      style={{
                                        backgroundColor: "#ef4444",
                                        color: "#fff",
                                      }}
                                      disabled={
                                        !podeGravar ||
                                        !podeAlterarSolicitacao(item)
                                      }
                                      onClick={() => setExcluirId(item.id)}
                                    />
                                  </>
                                )}

                              {area === "Folha de Pagamento" &&
                                item.situacao === "Em Atendimento" && (
                                  <BotaoSeplag
                                    icon="pi pi-verified"
                                    style={{
                                      backgroundColor: "#22c55e",
                                      color: "#fff",
                                    }}
                                    tooltip="Continuar Atendimento"
                                    aria-label={`Continuar Atendimento ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                                    onClick={() => abrir(item, false)}
                                  />
                                )}

                              <BotaoSeplag
                                icon="pi pi-history"
                                style={{
                                  backgroundColor: "#64748b",
                                  color: "#fff",
                                }}
                                tooltip="Histórico"
                                aria-label={`Histórico ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}`}
                                onClick={() => setHistoricoId(item.id)}
                              />
                            </div>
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
                <h2>
                  {editandoId ? "Editar solicitação" : "Nova solicitação"}
                </h2>
                <p>
                  {area === "Conformidade"
                    ? "Preencha os dados e escolha a área de destino da solicitação."
                    : "Preencha os dados da solicitação e encaminhe para a Conformidade."}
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
                {area === "Conformidade" && (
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
                      <option value="">Selecione a prioridade</option>
                      {PRIORIDADES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </Campo>
                )}
                {area === "Conformidade" && !editandoId && (
                  <Campo titulo="Área de destino" obrigatorio>
                    <select
                      required
                      value={destinoAbertura}
                      onChange={(e) =>
                        setDestinoAbertura(
                          e.target.value as "Setorial" | "Folha de Pagamento",
                        )
                      }
                    >
                      <option value="Setorial">Setorial</option>
                      <option value="Folha de Pagamento">
                        Folha de Pagamento
                      </option>
                    </select>
                  </Campo>
                )}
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
                    onChange={(e) => {
                      const numeros = e.target.value
                        .replace(/\D/g, "")
                        .slice(0, 6);
                      campo(
                        "competencia",
                        numeros.length > 2
                          ? `${numeros.slice(0, 2)}/${numeros.slice(2)}`
                          : numeros,
                      );
                    }}
                    placeholder="MM/AAAA"
                    inputMode="numeric"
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
                        onChange={(e) => {
                          const numeros = e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 11);
                          campo(
                            "cpf",
                            numeros
                              .replace(/^(\d{3})(\d)/, "$1.$2")
                              .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
                              .replace(
                                /(\d{3})\.(\d{3})\.(\d{3})(\d)/,
                                "$1.$2.$3-$4",
                              ),
                          );
                        }}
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
                label={
                  editandoId
                    ? "Salvar alterações"
                    : area === "Conformidade"
                      ? destinoAbertura === "Setorial"
                        ? "Enviar à Setorial"
                        : "Enviar à Folha"
                      : "Enviar à Conformidade"
                }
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
                <span className="sc-protocolo">{chamado.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)}</span>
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
                  [
                    "Prioridade",
                    normalizarPrioridade(chamado.prioridade) || "A definir",
                  ],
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
            {!somenteConsulta &&
            !encerrado(chamado) &&
            (area === chamado.responsavel ||
              acoesPermitidas(chamado, area).length > 0) &&
            (area !== "Setorial" ||
              ["Aberto", "Aguardando Setorial"].includes(chamado.situacao)) ? (
              <form onSubmit={registrar}>
                <SecaoProcessamentoFolha
                  titulo="Responder ou movimentar solicitação"
                  icone="pi pi-reply"
                  descricao={`Atuação atual: ${area} · Próxima área responsável: ${chamado.responsavel}.`}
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
                    {area === "Conformidade" && (
                      <Campo titulo="Prioridade" obrigatorio>
                        <select
                          required
                          value={prioridadeAnalise}
                          onChange={(e) =>
                            setPrioridadeAnalise(
                              e.target.value as DadosChamado["prioridade"],
                            )
                          }
                        >
                          <option value="">Selecione a prioridade</option>
                          {PRIORIDADES.map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      </Campo>
                    )}
                    <fieldset className="sc-escolha-acoes sc-amplo">
                      <legend>
                        O que deseja fazer?
                        <span className="sc-obrigatorio"> *</span>
                      </legend>
                      <div className="sc-cards-acoes">
                        {(
                          ["", ...acoesPermitidas(chamado, area)] as (
                            Acao | ""
                          )[]
                        )
                          .filter(
                            (opcao) =>
                              opcao !== "" || area === chamado.responsavel,
                          )
                          .map((opcao) => {
                            const visual =
                              apresentacaoAcoes[opcao || "mensagem"];
                            const titulo = opcao
                              ? ACOES[opcao].rotulo
                              : "Registrar mensagem";
                            return (
                              <label
                                key={opcao || "mensagem"}
                                className={`sc-card-acao${acao === opcao ? " sc-card-acao--selecionado" : ""}`}
                              >
                                <input
                                  type="radio"
                                  name="acao-solicitacao"
                                  value={opcao}
                                  checked={acao === opcao}
                                  onChange={() => setAcao(opcao)}
                                  aria-label={titulo}
                                />
                                <i
                                  className={`${visual.icone} sc-card-acao-icone sc-card-acao-icone--${visual.cor}`}
                                  aria-hidden="true"
                                />
                                <strong>{titulo}</strong>
                                <span className="sc-card-acao-descricao">
                                  {visual.descricao}
                                </span>
                                {acao === opcao && (
                                  <i
                                    className="pi pi-check-circle sc-card-acao-check"
                                    aria-hidden="true"
                                  />
                                )}
                              </label>
                            );
                          })}
                      </div>
                    </fieldset>
                    <Campo
                      titulo={apresentacaoAcao.label}
                      obrigatorio={acao !== "analisar"}
                      amplo
                    >
                      <textarea
                        required={acao !== "analisar"}
                        rows={4}
                        value={mensagem}
                        onChange={(e) => setMensagem(e.target.value)}
                        maxLength={5000}
                        placeholder={apresentacaoAcao.placeholder}
                      />
                    </Campo>
                  </div>
                  <small className="sc-contador" aria-live="polite">
                    {mensagem.length.toLocaleString("pt-BR")}/5.000
                  </small>
                  {upload}
                  <div className="sc-acoes">
                    <BotaoSeplag
                      type="submit"
                      label={
                        acao
                          ? ACOES[acao].rotulo
                          : area === chamado.responsavel
                            ? "Registrar mensagem"
                            : "Selecione uma ação"
                      }
                      icon="pi pi-send"
                      disabled={
                        !podeGravar || (!acao && area !== chamado.responsavel)
                      }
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
          titulo={`Histórico — ${registroHistorico?.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`) ?? ""}`}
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
              <header className="sc-historico-resumo" aria-label="Informações da solicitação">
                <h3>{registroHistorico.assunto}</h3>
                <dl>
                  <div><dt>Situação</dt><dd>{registroHistorico.situacao}</dd></div>
                  <div><dt>Prioridade</dt><dd>{registroHistorico.prioridade || "A definir"}</dd></div>
                  <div><dt>Área responsável</dt><dd>{registroHistorico.responsavel}</dd></div>
                  <div><dt>Competência</dt><dd>{registroHistorico.competencia}</dd></div>
                  <div><dt>Folha</dt><dd>{registroHistorico.numeroFolha} — {nomeFolhaNaGrid(registroHistorico)}</dd></div>
                  <div><dt>Abrangência</dt><dd>{registroHistorico.escopo}</dd></div>
                  <div><dt>Órgão</dt><dd>{registroHistorico.orgao || "—"}</dd></div>
                  <div><dt>Solicitante</dt><dd>{registroHistorico.solicitante}</dd></div>
                  <div><dt>Aberta em</dt><dd>{dataHora(registroHistorico.criadoEm)}</dd></div>
                </dl>
              </header>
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
          visible={Boolean(excluirId)}
          titulo="Excluir solicitação?"
          fechar={() => setExcluirId(undefined)}
          labelFechar="Manter solicitação"
          labelAcao="Excluir"
          iconAcao="pi pi-trash"
          tamanho="480px"
          funcAcao={() => {
            const item = chamados.find((c) => c.id === excluirId);
            if (area !== "Setorial" || !item || !podeAlterarSolicitacao(item)) {
              setErro("Esta solicitação não pode ser excluída.");
              setExcluirId(undefined);
              return;
            }
            if (gravar(chamados.filter((c) => c.id !== excluirId))) {
              setExcluirId(undefined);
              setFeedback("Solicitação excluída.");
            }
          }}
        >
          <p>A solicitação será removida. Deseja continuar?</p>
        </ModalSeplag>
        <ModalSeplag
          visible={confirmarSaida}
          titulo="Descartar alterações?"
          fechar={() => setConfirmarSaida(false)}
          labelFechar="Continuar preenchendo"
          labelAcao="Descartar e voltar"
          iconAcao="pi pi-trash"
          tamanho="min(600px, 94vw)"
          customFooter={
            <div className="sc-confirmacao-acoes">
              <BotaoVoltarSeplag
                label="Continuar preenchendo"
                icon="pi pi-times"
                onClick={() => setConfirmarSaida(false)}
              />
              <BotaoSeplag
                variant="save"
                raised
                autoFocus
                label="Descartar e voltar"
                icon="pi pi-trash"
                onClick={() => {
                  setConfirmarSaida(false);
                  setEditandoId(undefined);
                  setForm(formularioInicial());
                  limparComposicao();
                  setTela("lista");
                }}
              />
            </div>
          }
        >
          <p>As informações ainda não enviadas serão descartadas.</p>
        </ModalSeplag>
      </main>
    </SiconformShell>
  );
}
