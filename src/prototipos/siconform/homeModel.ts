import { encerrado, type Area, type Chamado } from "./model";
import { semMovimentacao } from "./dashboardModel";

export interface UsuarioOperacional {
  nome: string;
  orgao?: string;
}
export interface ConsultaRecente {
  id: string;
  data: string;
}
const normalizar = (valor: string) =>
  valor.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

const chaveRecentes = (nome: string) =>
  `sigep.siconform.recentes.${normalizar(nome)}`;
export function carregarConsultas(nome: string): ConsultaRecente[] {
  try {
    const dados: unknown = JSON.parse(
      sessionStorage.getItem(chaveRecentes(nome)) ?? "[]",
    );
    return Array.isArray(dados)
      ? dados
          .filter(
            (item) =>
              item &&
              typeof item.id === "string" &&
              typeof item.data === "string" &&
              Number.isFinite(Date.parse(item.data)),
          )
          .slice(0, 20)
      : [];
  } catch {
    return [];
  }
}
export function registrarConsulta(
  consultas: ConsultaRecente[],
  id: string,
  nome: string,
  data = new Date().toISOString(),
): ConsultaRecente[] {
  const novas = [
    { id, data },
    ...consultas.filter((item) => item.id !== id),
  ].slice(0, 20);
  try {
    sessionStorage.setItem(chaveRecentes(nome), JSON.stringify(novas));
  } catch {
    /* A consulta continua disponível sem armazenamento. */
  }
  return novas;
}

export function dadosOperacionais(
  chamados: Chamado[],
  area: Area,
  usuario: UsuarioOperacional,
  consultas: ConsultaRecente[],
  agora = Date.now(),
) {
  const pendentes = chamados.filter(
    (item) => !encerrado(item) && item.responsavel === area,
  );
  const prioridade = { Alta: 0, Média: 1, Baixa: 2, "": 3 };
  const minhasPendencias = [...pendentes]
    .sort(
      (a, b) =>
        prioridade[a.prioridade] - prioridade[b.prioridade] ||
        a.atualizadoEm.localeCompare(b.atualizadoEm),
    )
    .slice(0, 5);
  const retornoSituacao =
    area === "Setorial"
      ? "Aguardando Setorial"
      : area === "Conformidade"
        ? "Corrigido"
        : "Encaminhado a Folha";
  const recentes = chamados
    .map((chamado) => {
      const datas = [
        ...consultas
          .filter((item) => item.id === chamado.id)
          .map((item) => Date.parse(item.data)),
        ...chamado.historico
          .filter((item) => normalizar(item.autor) === normalizar(usuario.nome))
          .map((item) => Date.parse(item.data)),
      ].filter(Number.isFinite);
      return { chamado, data: datas.length ? Math.max(...datas) : undefined };
    })
    .filter(
      (item): item is { chamado: Chamado; data: number } =>
        item.data !== undefined,
    )
    .sort((a, b) => b.data - a.data)
    .slice(0, 5)
    .map((item) => item.chamado);
  return {
    criticas: pendentes.filter(
      (item) =>
        item.prioridade === "Alta" ||
        item.situacao === retornoSituacao ||
        semMovimentacao(item, agora),
    ).length,
    pendentes,
    minhasPendencias,
    recentes,
    altas: pendentes.filter((item) => item.prioridade === "Alta").length,
    semMovimentacao: pendentes.filter((item) => semMovimentacao(item, agora))
      .length,
    aguardandoResposta: pendentes.filter(
      (item) => item.situacao === retornoSituacao,
    ).length,
    retornoSituacao,
  };
}

export interface AvisoSiconform {
  id: string;
  tipo: "urgente" | "informativo" | "regra" | "atualizacao";
  titulo: string;
  data: string;
  texto: string;
}
export const avisosSiconform: AvisoSiconform[] = [
  {
    id: "historico",
    tipo: "atualizacao",
    titulo: "Acompanhe o histórico das solicitações",
    data: "2026-12-07T12:00:00Z",
    texto:
      "O botão Histórico reúne a linha do tempo da solicitação, com responsáveis, pareceres e anexos de cada movimentação.",
  },
  {
    id: "prioridade",
    tipo: "regra",
    titulo: "Prioridade definida pela Conformidade",
    data: "2026-12-07T11:00:00Z",
    texto:
      "A Conformidade define a prioridade das solicitações. Novas solicitações da Setorial ficam com prioridade A definir até a avaliação da área responsável.",
  },
  {
    id: "area",
    tipo: "informativo",
    titulo: "Consulte as pendências da sua área",
    data: "2026-12-07T10:00:00Z",
    texto:
      "Selecione sua área de atuação no cabeçalho. O atalho Pendentes comigo apresenta as solicitações em andamento sob responsabilidade da área selecionada. O ícone de olho permite consultar os dados sem movimentar a solicitação.",
  },
];
