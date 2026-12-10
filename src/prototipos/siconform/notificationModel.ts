import { ACOES, type Area, type Chamado, type Interacao } from "./model";

export const TIPOS_NOTIFICACAO = {
  recebimento: {
    titulo: "Nova solicitação recebida",
    icone: "pi pi-inbox",
    cor: "azul",
  },
  analise: {
    titulo: "Solicitação em análise",
    icone: "pi pi-search",
    cor: "azul",
  },
  encaminhamento: {
    titulo: "Solicitação encaminhada",
    icone: "pi pi-arrow-right",
    cor: "azul",
  },
  devolucao: {
    titulo: "Solicitação devolvida",
    icone: "pi pi-replay",
    cor: "ambar",
  },
  complementacao: {
    titulo: "Solicitação atualizada",
    icone: "pi pi-file-edit",
    cor: "azul",
  },
  conclusao: {
    titulo: "Solicitação concluída",
    icone: "pi pi-check-circle",
    cor: "verde",
  },
  cancelamento: {
    titulo: "Solicitação cancelada",
    icone: "pi pi-times-circle",
    cor: "vermelho",
  },
} as const;
export type TipoNotificacao = keyof typeof TIPOS_NOTIFICACAO;
export interface Notificacao {
  id: string;
  chamadoId: string;
  protocolo: string;
  tipo: TipoNotificacao;
  descricao: string;
  origem: Area;
  data: string;
  destino?: Area;
  solicitante: boolean;
}
const normalizar = (valor: string) =>
  valor.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
function movimento(
  item: Interacao,
): { tipo: TipoNotificacao; destino?: Area } | undefined {
  if (["Solicitação aberta", "Chamado aberto"].includes(item.acao))
    return {
      tipo: "recebimento",
      destino:
        item.destino ??
        (item.area === "Conformidade" ? "Folha de Pagamento" : "Conformidade"),
    };
  const regra = Object.entries(ACOES).find(
    ([, regra]) => regra.rotulo === item.acao,
  );
  if (regra) {
    const tipos: Record<string, TipoNotificacao> = {
      analisar: "analise",
      complementar: "devolucao",
      responder: "complementacao",
      encaminhar: "encaminhamento",
      atender: "complementacao",
      validar: "encaminhamento",
      concluir: "conclusao",
      devolver: "devolucao",
      cancelar: "cancelamento",
    };
    return { tipo: tipos[regra[0]], destino: regra[1].destino };
  }
  if (
    [
      "Mensagem registrada",
      "Solicitação editada",
      "Prioridade definida",
    ].includes(item.acao)
  )
    return { tipo: "complementacao" };
}

/** Uma identidade por movimentação; os dois papéis nunca duplicam a notificação. */
export function gerarNotificacoes(
  chamados: Chamado[],
  usuario: { nome: string; orgao?: string },
): Notificacao[] {
  return chamados.flatMap((chamado) => {
    const propria =
      normalizar(chamado.solicitante) === normalizar(usuario.nome);
    if (
      !propria &&
      usuario.orgao &&
      normalizar(usuario.orgao) !== normalizar(chamado.orgao)
    )
      return [];
    return chamado.historico.flatMap((item) => {
      const evento = movimento(item);
      if (!evento) return [];
      return [
        {
          id: `${chamado.id}:${item.id}`,
          chamadoId: chamado.id,
          protocolo: chamado.protocolo,
          tipo: evento.tipo,
          destino: evento.destino,
          solicitante: propria,
          origem: item.area,
          data: item.data,
          descricao: `${item.acao}.${item.mensagem ? ` ${item.mensagem}` : ""}`,
        },
      ];
    });
  });
}
export function reunirNotificacoes(
  antigas: Notificacao[],
  novas: Notificacao[],
): Notificacao[] {
  return [
    ...new Map([...antigas, ...novas].map((item) => [item.id, item])).values(),
  ].sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
}
export interface FiltrosNotificacoes {
  busca: string;
  tipo: string;
  inicio: string;
  fim: string;
}
export const filtrosNotificacoesVazios: FiltrosNotificacoes = {
  busca: "",
  tipo: "",
  inicio: "",
  fim: "",
};
export function filtrarNotificacoes(
  itens: Notificacao[],
  lidas: string[],
  aba: string,
  filtros: FiltrosNotificacoes,
): Notificacao[] {
  const busca = normalizar(filtros.busca);
  return itens.filter((item) => {
    const dia = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Cuiaba",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(item.data));
    return (
      (aba === "todas" || (aba === "lidas") === lidas.includes(item.id)) &&
      (!filtros.tipo || item.tipo === filtros.tipo) &&
      (!filtros.inicio || dia >= filtros.inicio) &&
      (!filtros.fim || dia <= filtros.fim) &&
      (!busca ||
        normalizar(
          `${item.protocolo} ${item.protocolo.replace(/^SC-(\d{4})-(\d+)$/, (_, ano, numero) => `${numero.padStart(4, "0")}/${ano}`)} ${TIPOS_NOTIFICACAO[item.tipo].titulo} ${item.descricao}`,
        ).includes(busca))
    );
  });
}
