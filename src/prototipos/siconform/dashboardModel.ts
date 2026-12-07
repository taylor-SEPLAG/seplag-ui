import {
  AREAS,
  encerrado,
  pertenceAoUsuario,
  type Area,
  type Chamado,
} from "./model";
import { dataEncerramento, diaCuiaba } from "./solicitacaoMetrics";

export const DIAS_SEM_MOVIMENTACAO = 5;
export function semMovimentacao(chamado: Chamado, agora = Date.now()): boolean {
  const ultima = Date.parse(chamado.atualizadoEm);
  return (
    !encerrado(chamado) &&
    Number.isFinite(ultima) &&
    agora - ultima > DIAS_SEM_MOVIMENTACAO * 86400000
  );
}
export interface FiltrosGerenciais {
  minhas: boolean;
  incluirArea: string;
  prioridade: string;
  competencia: string;
  abrangencia: string;
  orgao: string;
  origem: string;
  parados: boolean;
  inicio: string;
  fim: string;
  solicitante: string;
  encerradas: boolean;
  acimaMedia: string;
}
export const filtrosGerenciaisVazios: FiltrosGerenciais = {
  minhas: false,
  incluirArea: "",
  prioridade: "",
  competencia: "",
  abrangencia: "",
  orgao: "",
  origem: "",
  parados: false,
  inicio: "",
  fim: "",
  solicitante: "",
  encerradas: false,
  acimaMedia: "",
};
export function filtrosDoPainel(
  parametros: URLSearchParams,
): FiltrosGerenciais {
  return {
    ...filtrosGerenciaisVazios,
    minhas: parametros.get("minhas") === "1",
    incluirArea: AREAS.includes(parametros.get("incluirArea") as Area)
      ? parametros.get("incluirArea")!
      : "",
    prioridade: parametros.get("prioridade") ?? "",
    competencia: parametros.get("competencia") ?? "",
    abrangencia: parametros.get("abrangencia") ?? "",
    orgao: parametros.get("orgao") ?? "",
    origem: parametros.get("origem") ?? "",
    parados: parametros.get("parados") === "1",
    inicio: parametros.get("inicio") ?? "",
    fim: parametros.get("fim") ?? "",
    solicitante: parametros.get("solicitante") ?? "",
    encerradas: parametros.get("encerradas") === "1",
    acimaMedia: parametros.get("acimaMedia") ?? "",
  };
}
export function atendeFiltrosGerenciais(
  chamado: Chamado,
  filtros: FiltrosGerenciais,
  agora = Date.now(),
): boolean {
  const normalizar = (valor: string) =>
    valor.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
  const data = diaCuiaba(
    filtros.encerradas ? (dataEncerramento(chamado) ?? "") : chamado.criadoEm,
  );
  return (
    (!filtros.minhas ||
      pertenceAoUsuario(chamado) ||
      (Boolean(filtros.incluirArea) &&
        chamado.responsavel === filtros.incluirArea)) &&
    (!filtros.prioridade ||
      (filtros.prioridade === "pendente"
        ? !chamado.prioridade
        : chamado.prioridade === filtros.prioridade)) &&
    (!filtros.competencia || chamado.competencia === filtros.competencia) &&
    (!filtros.abrangencia || chamado.escopo === filtros.abrangencia) &&
    (!filtros.orgao ||
      normalizar(chamado.orgao) === normalizar(filtros.orgao)) &&
    (!filtros.origem || origemSolicitacao(chamado) === filtros.origem) &&
    (!filtros.parados || semMovimentacao(chamado, agora)) &&
    (!filtros.solicitante ||
      normalizar(chamado.solicitante) === normalizar(filtros.solicitante)) &&
    (!filtros.encerradas || encerrado(chamado)) &&
    (!filtros.inicio || (Boolean(data) && data >= filtros.inicio)) &&
    (!filtros.fim || (Boolean(data) && data <= filtros.fim)) &&
    (!filtros.acimaMedia ||
      (!encerrado(chamado) &&
        agora - Date.parse(chamado.criadoEm) > Number(filtros.acimaMedia)))
  );
}
export function percentual(quantidade: number, total: number): string {
  return `${(total ? (quantidade / total) * 100 : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}
export function dataMovimentacao(valor: string, agora = new Date()): string {
  const data = new Date(valor);
  if (!Number.isFinite(data.getTime())) return "Data não informada";
  const fuso = { timeZone: "America/Cuiaba" };
  const dia = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      ...fuso,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    ...fuso,
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
  if (dia(data) === dia(agora)) return `Hoje, às ${hora}`;
  if (dia(data) === dia(new Date(agora.getTime() - 86400000)))
    return `Ontem, às ${hora}`;
  return `${new Intl.DateTimeFormat("pt-BR", { ...fuso, dateStyle: "short" }).format(data)}, às ${hora}`;
}

export function origemSolicitacao(chamado: Chamado): Area | undefined {
  const abertura = chamado.historico.find((item) =>
    ["Solicitação aberta", "Chamado aberto"].includes(item.acao),
  );
  return abertura?.area ?? chamado.historico[0]?.area;
}

export interface GrupoGerencial {
  nome: string;
  quantidade: number;
}

export function agrupar(
  chamados: Chamado[],
  chave: (item: Chamado) => string,
): GrupoGerencial[] {
  const grupos = new Map<string, GrupoGerencial>();
  for (const chamado of chamados) {
    const nome = chave(chamado).trim().replace(/\s+/g, " ") || "Não informado";
    const id = nome.toLocaleLowerCase("pt-BR");
    const grupo = grupos.get(id) ?? { nome, quantidade: 0 };
    grupo.quantidade++;
    grupos.set(id, grupo);
  }
  return [...grupos.values()].sort(
    (a, b) =>
      b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, "pt-BR"),
  );
}

export function dadosGerenciais(chamados: Chamado[]) {
  const setorial = chamados.filter(
    (item) => origemSolicitacao(item) === "Setorial",
  );
  const conformidade = chamados.filter(
    (item) => origemSolicitacao(item) === "Conformidade",
  );
  return {
    setorial: setorial.length,
    conformidade: conformidade.length,
    outrasOrigens: chamados.length - setorial.length - conformidade.length,
    orgaos: agrupar(setorial, (item) => item.orgao),
    competencias: agrupar(chamados, (item) => item.competencia).sort((a, b) => {
      const periodo = (valor: string) =>
        /^(0[1-9]|1[0-2])\/\d{4}$/.test(valor)
          ? Number(valor.slice(3) + valor.slice(0, 2))
          : 0;
      return periodo(b.nome) - periodo(a.nome);
    }),
    abrangencias: agrupar(chamados, (item) =>
      item.escopo === "Toda a folha" ? "Toda Folha" : item.escopo,
    ),
  };
}
