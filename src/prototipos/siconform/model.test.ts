// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import {
  acoesPermitidas,
  carregar,
  criar,
  movimentar,
  salvar,
  STORAGE,
  normalizarPrioridade,
  SITUACOES,
  AREAS,
  vazio,
} from "./model";
const dados = () => ({
  ...vazio(),
  assunto: "Conferir pagamento",
  solicitante: "Ana Ribeiro",
  orgao: "SEPLAG",
  numeroFolha: "7",
  nomeFolha: "Folha informada manualmente",
  competencia: "12/2026",
  escopo: "Grupo de eleitos" as const,
  grupoEleitos: "Grupo informado manualmente",
  descricao: "Revisar os lançamentos do grupo informado.",
});
beforeEach(() => localStorage.clear());
it("preserva os dados manuais e gera protocolos sem duplicar", () => {
  const primeiro = criar(dados(), [], "Setorial");
  const segundo = criar(dados(), [primeiro], "Setorial");
  expect(segundo.protocolo).not.toBe(primeiro.protocolo);
  expect(primeiro.nomeFolha).toBe("Folha informada manualmente");
  expect(primeiro.grupoEleitos).toBe("Grupo informado manualmente");
  expect(primeiro.responsavel).toBe("Conformidade");
  expect(primeiro.situacao).toBe("Aberto");
});
it("executa complemento, atendimento e validação respeitando as áreas", () => {
  let chamado = criar(dados(), [], "Setorial");
  expect(acoesPermitidas(chamado, "Setorial")).toEqual(["cancelar"]);
  expect(() =>
    movimentar(
      chamado,
      "Folha de Pagamento",
      "Equipe Folha",
      "Analisar",
      "analisar",
    ),
  ).toThrow();
  chamado = movimentar(chamado, "Conformidade", "Ana", "Recebido", "analisar");
  chamado = movimentar(
    chamado,
    "Conformidade",
    "Ana",
    "Informe o período",
    "complementar",
  );
  expect(chamado.responsavel).toBe("Setorial");
  chamado = movimentar(
    chamado,
    "Setorial",
    "Maria",
    "Período dezembro",
    "responder",
  );
  chamado = movimentar(
    chamado,
    "Conformidade",
    "Ana",
    "Solicito ajuste",
    "encaminhar",
  );
  chamado = movimentar(
    chamado,
    "Folha de Pagamento",
    "Carlos",
    "Atendimento iniciado",
    "atender",
  );
  chamado = movimentar(
    chamado,
    "Folha de Pagamento",
    "Carlos",
    "Ajuste realizado",
    "validar",
  );
  expect(chamado.situacao).toBe("Em Analise");
  chamado = movimentar(
    chamado,
    "Conformidade",
    "Ana",
    "Conferência concluída",
    "concluir",
  );
  expect(chamado.situacao).toBe("Concluido");
  expect(chamado.historico).toHaveLength(8);
  expect(() =>
    movimentar(chamado, "Setorial", "Maria", "Nova mensagem"),
  ).toThrow(/encerrada/);
});
it("exige justificativa e limpa dados da abrangência não selecionada", () => {
  const chamado = criar(
    { ...dados(), cpf: "12345678901", matricula: "123", numeroVinculo: "2" },
    [],
    "Setorial",
  );
  expect(chamado.cpf).toBe("");
  expect(chamado.matricula).toBe("");
  expect(() =>
    movimentar(chamado, "Conformidade", "Ana", " ", "analisar"),
  ).not.toThrow();
  const emAnalise = movimentar(chamado, "Conformidade", "Ana", "", "analisar");
  expect(emAnalise.situacao).toBe("Em Analise");
  expect(emAnalise.historico.at(-1)?.acao).toBe("Iniciar análise");
  expect(() =>
    movimentar(emAnalise, "Conformidade", "Ana", " ", "encaminhar"),
  ).toThrow(/mensagem/);
  expect(() => movimentar(emAnalise, "Conformidade", "Ana", " ")).toThrow(
    /mensagem/,
  );
  expect(() =>
    criar({ ...dados(), escopo: "CPF", cpf: "" }, [], "Setorial"),
  ).toThrow(/CPF/);
  expect(() => criar({ ...dados(), grupoEleitos: "" }, [], "Setorial")).toThrow(
    /grupo/,
  );
  expect(() =>
    criar({ ...dados(), competencia: "13/2026" }, [], "Setorial"),
  ).toThrow(/competência/);
});
it("salva as solicitações independentemente dos dados da folha e preserva armazenamento corrompido", () => {
  const chamado = criar(dados(), [], "Setorial");
  salvar([chamado]);
  expect(carregar().chamados).toEqual([chamado]);
  localStorage.setItem(STORAGE, "[]");
  expect(carregar().chamados).toEqual([]);
  localStorage.setItem(STORAGE, "{corrompido");
  expect(carregar().erro).toBeTruthy();
  expect(localStorage.getItem(STORAGE)).toBe("{corrompido");
});

it("inclui uma solicitação por situação com as ações corretas de cada área", () => {
  const { chamados } = carregar();
  expect(chamados).toHaveLength(SITUACOES.length + 3);
  expect(new Set(chamados.map((c) => c.situacao))).toEqual(new Set(SITUACOES));
  expect(chamados.filter((c) => c.situacao === "Aberto")).toHaveLength(4);
  expect(new Set(chamados.map((c) => c.protocolo)).size).toBe(chamados.length);
  const esperadas: Record<string, Partial<Record<string, string[]>>> = {
    Aberto: { Setorial: ["cancelar"], Conformidade: ["analisar"] },

    "Em Analise": { Conformidade: ["complementar", "encaminhar", "concluir"] },
    "Aguardando Setorial": { Setorial: ["responder", "cancelar"] },
    "Encaminhado a Folha": { "Folha de Pagamento": ["atender"] },
    "Em Atendimento": { "Folha de Pagamento": ["validar"] },

    Concluido: {},
    Cancelado: {},
  };
  for (const chamado of chamados) {
    for (const area of AREAS)
      expect(acoesPermitidas(chamado, area)).toEqual(
        esperadas[chamado.situacao][area] ?? [],
      );
    expect(chamado.historico.length).toBeGreaterThan(0);
    expect(chamado.historico.at(-1)?.data).toBe(chamado.atualizadoEm);
  }
});
it("completa os exemplos anteriores uma única vez e preserva solicitações já movimentados", () => {
  const legados = carregar().chamados.filter((c) =>
    ["Aberto", "Em Analise", "Encaminhado a Folha"].includes(c.situacao),
  );
  salvar(legados);
  const migrados = carregar().chamados;
  expect(migrados).toHaveLength(SITUACOES.length + 3);
  for (const legado of legados)
    expect(migrados.find((c) => c.id === legado.id)).toEqual(legado);
  const aberto = migrados.find((c) => c.situacao === "Aberto")!;
  const alterado = movimentar(
    aberto,
    "Conformidade",
    "Ana",
    "Análise iniciada",
    "analisar",
  );
  salvar(migrados.map((c) => (c.id === aberto.id ? alterado : c)));
  expect(carregar().chamados).toHaveLength(SITUACOES.length + 3);
  expect(
    carregar().chamados.some(
      (c) => c.id === aberto.id && c.situacao === "Aberto",
    ),
  ).toBe(false);
});

it("adapta prioridades antigas preservando os demais dados", () => {
  const alta = criar({ ...dados(), prioridade: "Alta" }, [], "Setorial");
  const normal = {
    ...alta,
    id: "normal",
    protocolo: "SC-2026-0100",
    prioridade: "Normal",
  };
  const urgente = {
    ...alta,
    id: "urgente",
    protocolo: "SC-2026-0101",
    prioridade: "Urgente",
  };
  localStorage.setItem(STORAGE, JSON.stringify([normal, urgente, alta]));
  const lista = carregar().chamados;
  expect(lista.map((c) => c.prioridade)).toEqual(["Média", "Alta", "Alta"]);
  expect(lista[0].historico).toEqual(normal.historico);
  expect(lista[0].solicitante).toBe(normal.solicitante);
});

it.each([
  ["Normal", "Média"],
  ["Urgente", "Alta"],
  ["alta", "Alta"],
  [" media ", "Média"],
  ["MÉDIA", "Média"],
  ["baixa", "Baixa"],
])("padroniza %s como %s", (origem, esperado) => {
  expect(normalizarPrioridade(origem)).toBe(esperado);
});

it("exige vinculo somente quando a matricula do CPF estiver preenchida", () => {
  const formulario = {
    ...dados(),
    escopo: "CPF" as const,
    cpf: "12345678901",
    matricula: "123",
    numeroVinculo: " ",
  };
  expect(() => criar(formulario, [], "Setorial")).toThrow(/v\u00ednculo/);
  expect(() =>
    criar({ ...formulario, numeroVinculo: "1" }, [], "Setorial"),
  ).not.toThrow();
  expect(() =>
    criar({ ...formulario, matricula: " " }, [], "Setorial"),
  ).not.toThrow();
  expect(() =>
    criar({ ...formulario, escopo: "Grupo de eleitos" }, [], "Setorial"),
  ).not.toThrow();
});

it("converte situacoes antigas sem perder solicitacoes", () => {
  const chamado = criar(dados(), [], "Setorial");
  for (const [antiga, atual] of [
    ["Aberto", "Aberto"],
    ["Aguardando valida\u00e7\u00e3o", "Em Analise"],
    ["Conclu\u00eddo", "Concluido"],
  ]) {
    localStorage.setItem(
      STORAGE,
      JSON.stringify([{ ...chamado, situacao: antiga }]),
    );
    const resultado = carregar();
    expect(resultado.erro).toBeUndefined();
    expect(resultado.chamados[0].situacao).toBe(atual);
    expect(resultado.chamados[0].id).toBe(chamado.id);
  }
});
