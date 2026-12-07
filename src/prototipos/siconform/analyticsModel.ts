import {
  AREAS,
  PRIORIDADES,
  SITUACOES,
  encerrado,
  type Chamado,
} from "./model";
import { agrupar, origemSolicitacao, semMovimentacao } from "./dashboardModel";
import {
  DIA_MS,
  dataEncerramento,
  diaCuiaba,
  permanenciaPorArea,
  primeiraResposta,
} from "./solicitacaoMetrics";

export type TipoPeriodo = "7" | "30" | "90" | "competencia" | "personalizado";
export interface PeriodoGerencial {
  tipo: TipoPeriodo;
  competencia: string;
  inicio: string;
  fim: string;
}
export interface JanelaGerencial {
  inicio: string;
  fim: string;
  competencia?: string;
  valida: boolean;
}
export function deslocarDia(dia: string, quantidade: number): string {
  return new Date(Date.parse(`${dia}T12:00:00Z`) + quantidade * DIA_MS)
    .toISOString()
    .slice(0, 10);
}
export function janelaDoPeriodo(
  periodo: PeriodoGerencial,
  agora: number,
): JanelaGerencial {
  const hoje = diaCuiaba(agora);
  if (periodo.tipo === "competencia")
    return {
      inicio: "",
      fim: "",
      competencia: periodo.competencia,
      valida: /^(0[1-9]|1[0-2])\/\d{4}$/.test(periodo.competencia),
    };
  const inicio =
    periodo.tipo === "personalizado"
      ? periodo.inicio
      : deslocarDia(hoje, 1 - Number(periodo.tipo));
  const fim = periodo.tipo === "personalizado" ? periodo.fim : hoje;
  const diaValido = (dia: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(dia) &&
    Number.isFinite(Date.parse(dia)) &&
    new Date(`${dia}T12:00:00Z`).toISOString().slice(0, 10) === dia;
  return {
    inicio,
    fim,
    valida: diaValido(inicio) && diaValido(fim) && inicio <= fim,
  };
}
export function noPeriodo(
  data: string | undefined,
  janela: JanelaGerencial,
): boolean {
  if (!janela.valida || !data) return false;
  const dia = diaCuiaba(data);
  return (
    Boolean(dia) &&
    (!janela.inicio || dia >= janela.inicio) &&
    (!janela.fim || dia <= janela.fim)
  );
}
const media = (valores: number[]): number | undefined =>
  valores.length
    ? valores.reduce((soma, valor) => soma + valor, 0) / valores.length
    : undefined;
export interface PontoEvolucao {
  chave: string;
  rotulo: string;
  inicio: string;
  fim: string;
  abertas: number;
  encerradas: number;
}
export function dadosAnaliticos(
  todos: Chamado[],
  janela: JanelaGerencial,
  agora: number,
) {
  const elegiveis = janela.valida
    ? todos.filter(
        (item) =>
          !janela.competencia || item.competencia === janela.competencia,
      )
    : [];
  const registros = elegiveis.filter((item) =>
    noPeriodo(item.criadoEm, janela),
  );
  const encerradas = elegiveis.filter((item) =>
    noPeriodo(dataEncerramento(item), janela),
  );
  const andamento = registros.filter((item) => !encerrado(item));
  const duracoes = encerradas
    .map(
      (item) => Date.parse(dataEncerramento(item)!) - Date.parse(item.criadoEm),
    )
    .filter((valor) => Number.isFinite(valor) && valor >= 0);
  const tempoMedio = media(duracoes);
  const respostas = registros
    .map(primeiraResposta)
    .filter((valor): valor is number => valor !== undefined && valor >= 0);
  const limite = janela.fim
    ? Math.min(agora, Date.parse(`${janela.fim}T23:59:59.999-04:00`))
    : agora;
  const permanencias = registros.map((item) =>
    permanenciaPorArea(item, limite),
  );
  const temposArea = AREAS.map((nome) => {
    const amostras = permanencias
      .map((item) => item[nome])
      .filter((valor): valor is number => valor !== undefined);
    return { nome, tempo: media(amostras), amostras: amostras.length };
  });
  const acimaMedia =
    tempoMedio === undefined
      ? []
      : andamento.filter(
          (item) => agora - Date.parse(item.criadoEm) > tempoMedio,
        );
  const dias = registros
    .flatMap((item) => [diaCuiaba(item.criadoEm)])
    .concat(encerradas.map((item) => diaCuiaba(dataEncerramento(item)!)))
    .filter(Boolean)
    .sort();
  const inicio =
    (janela.valida ? janela.inicio : "") || dias[0] || diaCuiaba(agora);
  const fim = (janela.valida ? janela.fim : "") || dias.at(-1) || inicio;
  const diasJanela =
    Math.round((Date.parse(fim) - Date.parse(inicio)) / DIA_MS) + 1;
  const granularidade =
    diasJanela <= 31 ? "dia" : diasJanela <= 100 ? "semana" : "mes";
  const pontos: PontoEvolucao[] = [];
  let cursor = inicio;
  // Uma janela longa usa meses; a quantidade de pontos cresce com os dados, sem truncar o período.
  while (cursor <= fim) {
    const proximo =
      granularidade === "dia"
        ? deslocarDia(cursor, 1)
        : granularidade === "semana"
          ? deslocarDia(cursor, 7)
          : new Date(
              Date.UTC(
                Number(cursor.slice(0, 4)),
                Number(cursor.slice(5, 7)),
                1,
                12,
              ),
            )
              .toISOString()
              .slice(0, 10);
    const ultimo =
      deslocarDia(proximo, -1) < fim ? deslocarDia(proximo, -1) : fim;
    const rotulo =
      granularidade === "mes"
        ? new Intl.DateTimeFormat("pt-BR", {
            month: "short",
            year: "2-digit",
            timeZone: "UTC",
          })
            .format(new Date(`${cursor}T12:00:00Z`))
            .replace(".", "")
        : `${cursor.slice(8)}/${cursor.slice(5, 7)}`;
    pontos.push({
      chave: cursor,
      rotulo,
      inicio: cursor,
      fim: ultimo,
      abertas: registros.filter((item) => {
        const dia = diaCuiaba(item.criadoEm);
        return dia >= cursor && dia <= ultimo;
      }).length,
      encerradas: encerradas.filter((item) => {
        const dia = diaCuiaba(dataEncerramento(item)!);
        return dia >= cursor && dia <= ultimo;
      }).length,
    });
    cursor = proximo;
  }
  let anteriores: Chamado[] = [];
  if (janela.competencia) {
    const [mes, ano] = janela.competencia.split("/").map(Number);
    const data = new Date(Date.UTC(ano, mes - 2, 1));
    const competenciaAnterior = `${String(data.getUTCMonth() + 1).padStart(2, "0")}/${data.getUTCFullYear()}`;
    anteriores = todos.filter(
      (item) => item.competencia === competenciaAnterior,
    );
  } else if (janela.valida) {
    const anterior = {
      ...janela,
      inicio: deslocarDia(inicio, -diasJanela),
      fim: deslocarDia(inicio, -1),
    };
    anteriores = todos.filter((item) => noPeriodo(item.criadoEm, anterior));
  }
  const distribuicoes = {
    area: agrupar(registros, (item) => item.responsavel),
    competencia: agrupar(registros, (item) => item.competencia).sort((a, b) =>
      (b.nome.slice(3) + b.nome.slice(0, 2)).localeCompare(
        a.nome.slice(3) + a.nome.slice(0, 2),
      ),
    ),
    abrangencia: agrupar(registros, (item) => item.escopo),
    orgao: agrupar(registros, (item) => item.orgao),
    solicitante: agrupar(registros, (item) => item.solicitante),
    prioridade: [...PRIORIDADES, "A definir"].map((nome) => ({
      nome,
      quantidade: registros.filter(
        (item) => (item.prioridade || "A definir") === nome,
      ).length,
    })),
  };
  return {
    registros,
    andamento,
    encerradas,
    duracoesValidas: duracoes.length,
    tempoMedio,
    primeiraResposta: media(respostas),
    respostasValidas: respostas.length,
    taxaConclusao: encerradas.length
      ? (encerradas.filter((item) => item.situacao === "Concluido").length /
          encerradas.length) *
        100
      : undefined,
    concluidas: registros.filter((item) => item.situacao === "Concluido")
      .length,
    canceladas: registros.filter((item) => item.situacao === "Cancelado")
      .length,
    altas: andamento.filter((item) => item.prioridade === "Alta"),
    paradas: andamento.filter((item) => semMovimentacao(item, agora)),
    aguardando: andamento.filter(
      (item) => item.situacao === "Aguardando Setorial",
    ),
    acimaMedia,
    temposArea,
    maiorTempo: [...temposArea]
      .filter((item) => item.tempo !== undefined)
      .sort((a, b) => b.tempo! - a.tempo!)[0],
    pontos,
    granularidade,
    pico: [...pontos]
      .filter((item) => item.abertas)
      .sort((a, b) => b.abertas - a.abertas)[0],
    variacao: anteriores.length
      ? ((registros.length - anteriores.length) / anteriores.length) * 100
      : undefined,
    anteriores: anteriores.length,
    situacoes: SITUACOES.map((nome) => ({
      nome,
      quantidade: registros.filter((item) => item.situacao === nome).length,
    })),
    distribuicoes,
    recentes: [...registros]
      .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
      .slice(0, 5),
    complementares: {
      taxaCancelamento: encerradas.length
        ? (encerradas.filter((item) => item.situacao === "Cancelado").length /
            encerradas.length) *
          100
        : undefined,
      idadeMediaBacklog: media(
        andamento.map((item) =>
          Math.max(0, limite - Date.parse(item.criadoEm)),
        ),
      ),
      origens: agrupar(
        registros,
        (item) => origemSolicitacao(item) ?? "Não informada",
      ),
      assuntos: agrupar(registros, (item) => item.assunto),
      encaminhadas: registros.filter((item) =>
        item.historico.some((evento) => evento.acao === "Encaminhar à Folha"),
      ).length,
      tempoPorPrioridade: PRIORIDADES.map((nome) => ({
        nome,
        tempo: media(
          encerradas
            .filter((item) => item.prioridade === nome)
            .map(
              (item) =>
                Date.parse(dataEncerramento(item)!) - Date.parse(item.criadoEm),
            )
            .filter((valor) => valor >= 0),
        ),
      })),
    },
  };
}
