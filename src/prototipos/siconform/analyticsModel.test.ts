import { expect, it } from "vitest";
import { dadosAnaliticos, janelaDoPeriodo, noPeriodo } from "./analyticsModel";
import { criar, vazio, type Chamado, type Interacao } from "./model";
import {
  dataEncerramento,
  diaCuiaba,
  permanenciaPorArea,
  primeiraResposta,
} from "./solicitacaoMetrics";
import { atendeFiltrosGerenciais, filtrosDoPainel } from "./dashboardModel";

const agora = Date.parse("2026-12-07T18:00:00Z");
const hora = 3600000;
const janela = { inicio: "2026-12-01", fim: "2026-12-07", valida: true };
function registro(id: string, criadoEm = "2026-12-01T12:00:00Z"): Chamado {
  return {
    ...criar(
      {
        ...vazio(),
        assunto: "Ajuste",
        descricao: "Conferir valores",
        numeroFolha: "1",
        nomeFolha: "Normal",
        escopo: "Toda a folha",
        solicitante: "Ana",
        orgao: "SEPLAG",
        competencia: "12/2026",
      },
      [],
      "Setorial",
    ),
    id,
    criadoEm,
    atualizadoEm: criadoEm,
    historico: [],
  };
}
function evento(
  data: string,
  acao: string,
  area: Interacao["area"],
  destino?: Interacao["destino"],
): Interacao {
  return {
    id: data + acao,
    data,
    acao,
    area,
    destino,
    autor: "Equipe",
    mensagem: "Parecer",
    anexos: [],
  };
}
it("considera dias locais inclusivos e valida datas personalizadas", () => {
  expect(diaCuiaba("2026-12-01T03:59:59Z")).toBe("2026-11-30");
  expect(noPeriodo("2026-12-08T03:59:59Z", janela)).toBe(true);
  expect(noPeriodo("2026-12-08T04:00:00Z", janela)).toBe(false);
  expect(
    janelaDoPeriodo({ tipo: "7", competencia: "", inicio: "", fim: "" }, agora),
  ).toEqual(janela);
  expect(
    janelaDoPeriodo(
      {
        tipo: "personalizado",
        competencia: "",
        inicio: "2026-02-30",
        fim: "2026-12-07",
      },
      agora,
    ).valida,
  ).toBe(false);
});
it("separa aberturas de encerramentos e preserva o recorte no drill-down", () => {
  const antigo = {
    ...registro("antigo", "2026-11-29T12:00:00Z"),
    situacao: "Concluido" as const,
    atualizadoEm: "2026-12-02T12:00:00Z",
  };
  const cancelado = {
    ...registro("cancelado"),
    situacao: "Cancelado" as const,
    atualizadoEm: "2026-12-03T12:00:00Z",
  };
  const aberto = registro("aberto");
  const todos = [antigo, cancelado, aberto];
  const dados = dadosAnaliticos(todos, janela, agora);
  expect(dados.registros).toHaveLength(2);
  expect(dados.encerradas).toHaveLength(2);
  expect(dados.tempoMedio).toBe(60 * hora);
  expect(dados.taxaConclusao).toBe(50);
  expect(dados.concluidas).toBe(0);
  expect(dados.canceladas).toBe(1);
  const filtros = filtrosDoPainel(
    new URLSearchParams({
      inicio: janela.inicio,
      fim: janela.fim,
      encerradas: "1",
    }),
  );
  expect(
    todos
      .filter((item) => atendeFiltrosGerenciais(item, filtros, agora))
      .map((item) => item.id),
  ).toEqual(["antigo", "cancelado"]);
  expect(dados.pontos.reduce((soma, ponto) => soma + ponto.encerradas, 0)).toBe(
    2,
  );
});
it("soma retornos à mesma área e encerra a contagem na conclusão", () => {
  const item = registro("fluxo");
  item.situacao = "Concluido";
  item.atualizadoEm = "2026-12-01T22:00:00Z";
  item.historico = [
    evento(item.criadoEm, "Solicitação aberta", "Setorial", "Conformidade"),
    evento(
      "2026-12-01T14:00:00Z",
      "Solicitar complemento",
      "Conformidade",
      "Setorial",
    ),
    evento(
      "2026-12-01T17:00:00Z",
      "Enviar complemento",
      "Setorial",
      "Conformidade",
    ),
    evento(
      "2026-12-01T18:00:00Z",
      "Encaminhar à Folha",
      "Conformidade",
      "Folha de Pagamento",
    ),
    evento(
      "2026-12-01T21:00:00Z",
      "Enviar para validação",
      "Folha de Pagamento",
      "Conformidade",
    ),
    evento(item.atualizadoEm, "Concluir solicitação", "Conformidade"),
  ];
  expect(permanenciaPorArea(item, agora)).toEqual({
    Conformidade: 4 * hora,
    Setorial: 3 * hora,
    "Folha de Pagamento": 3 * hora,
  });
  expect(primeiraResposta(item)).toBe(2 * hora);
  expect(dataEncerramento(item)).toBe(item.atualizadoEm);
  expect(permanenciaPorArea(item, Date.parse("2026-12-01T16:00:00Z"))).toEqual({
    Conformidade: 2 * hora,
    Setorial: 2 * hora,
  });
});
it("não inventa desempenho sem amostras e mantém as oito situações", () => {
  const dados = dadosAnaliticos([], janela, agora);
  expect(dados.tempoMedio).toBeUndefined();
  expect(dados.primeiraResposta).toBeUndefined();
  expect(dados.taxaConclusao).toBeUndefined();
  expect(dados.situacoes).toHaveLength(8);
  expect(dados.pontos).toHaveLength(7);
  expect(dados.temposArea.every((item) => item.tempo === undefined)).toBe(true);
});
it("agrupa janelas longas e ordena competências e rankings", () => {
  const itens = [
    registro("a"),
    { ...registro("b"), competencia: "01/2027", orgao: "SEFAZ" },
    { ...registro("c"), orgao: "SEFAZ" },
  ];
  const dados = dadosAnaliticos(
    itens,
    { inicio: "2026-01-01", fim: "2026-12-07", valida: true },
    agora,
  );
  expect(dados.granularidade).toBe("mes");
  expect(dados.pontos).toHaveLength(12);
  expect(dados.distribuicoes.competencia[0].nome).toBe("01/2027");
  expect(dados.distribuicoes.orgao[0]).toEqual({
    nome: "SEFAZ",
    quantidade: 2,
  });
  expect(
    dadosAnaliticos(
      itens,
      { inicio: "", fim: "", competencia: "01/2027", valida: true },
      agora,
    ).registros,
  ).toHaveLength(1);
});
