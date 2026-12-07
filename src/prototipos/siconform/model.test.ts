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
  definirPrioridade,
  editarSolicitacao,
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
it("encaminha a abertura da Conformidade diretamente à Folha", () => {
  const chamado = criar({ ...dados(), prioridade: "Alta" }, [], "Conformidade");
  expect(chamado.situacao).toBe("Encaminhado a Folha");
  expect(chamado.responsavel).toBe("Folha de Pagamento");
  expect(chamado.prioridade).toBe("Alta");
  expect(chamado.historico.at(-1)?.acao).toBe("Encaminhar à Folha");
  expect(acoesPermitidas(chamado, "Folha de Pagamento")).toEqual(["atender"]);
  expect(acoesPermitidas(chamado, "Conformidade")).toEqual([]);
});
it("permite à Conformidade direcionar a abertura para a Setorial e receber a resposta", () => {
  const chamado = criar(
    { ...dados(), prioridade: "Alta" },
    [],
    "Conformidade",
    undefined,
    [],
    "Setorial",
  );
  expect(chamado.responsavel).toBe("Setorial");
  expect(chamado.situacao).toBe("Aguardando Setorial");
  expect(chamado.historico[0].destino).toBe("Setorial");
  expect(chamado.historico.at(-1)?.acao).toBe("Solicitar complemento");
  expect(acoesPermitidas(chamado, "Folha de Pagamento")).toEqual([]);
  expect(acoesPermitidas(chamado, "Setorial")).toContain("responder");
  const resposta = movimentar(
    chamado,
    "Setorial",
    "Ana",
    "Informações verificadas.",
    "responder",
  );
  expect(resposta.situacao).toBe("Em Analise");
  expect(resposta.responsavel).toBe("Conformidade");
});
it("devolve um registro corrigido à Folha ou permite sua conclusão pela Conformidade", () => {
  const corrigido = carregar().chamados.find(
    (item) => item.situacao === "Corrigido",
  )!;
  expect(corrigido.responsavel).toBe("Conformidade");
  expect(acoesPermitidas(corrigido, "Conformidade")).toEqual([
    "concluir",
    "devolver",
  ]);
  expect(acoesPermitidas(corrigido, "Folha de Pagamento")).toEqual([]);
  const devolvido = movimentar(
    corrigido,
    "Conformidade",
    "Ana",
    "Rever os valores",
    "devolver",
  );
  expect(devolvido.situacao).toBe("Encaminhado a Folha");
  expect(devolvido.responsavel).toBe("Folha de Pagamento");
  const atendimento = movimentar(
    devolvido,
    "Folha de Pagamento",
    "Ana",
    "Revisando",
    "atender",
  );
  const reenviado = movimentar(
    atendimento,
    "Folha de Pagamento",
    "Ana",
    "Ajuste revisado",
    "validar",
  );
  expect(reenviado.situacao).toBe("Corrigido");
  expect(
    movimentar(reenviado, "Conformidade", "Ana", "Validado", "concluir")
      .situacao,
  ).toBe("Concluido");
});
it("permite registrar mensagens somente à área responsável atual", () => {
  const chamado = criar(dados(), [], "Setorial");
  expect(() =>
    movimentar(chamado, "Setorial", "Ana", "Mensagem externa"),
  ).toThrow(/responsável/);
  expect(() =>
    movimentar(chamado, "Folha de Pagamento", "Ana", "Mensagem externa"),
  ).toThrow(/responsável/);
  expect(
    movimentar(
      chamado,
      "Conformidade",
      "Ana",
      "Mensagem permitida",
    ).historico.at(-1)?.mensagem,
  ).toBe("Mensagem permitida");
  const analisado = movimentar(chamado, "Conformidade", "Ana", "", "analisar");
  const aguardando = movimentar(
    analisado,
    "Conformidade",
    "Ana",
    "Solicito documentos",
    "complementar",
  );
  expect(() =>
    movimentar(aguardando, "Conformidade", "Ana", "Mensagem externa"),
  ).toThrow(/responsável/);
  expect(
    movimentar(aguardando, "Setorial", "Ana", "Complemento").historico.at(-1)
      ?.mensagem,
  ).toBe("Complemento");
});
it("reserva a definição da prioridade à Conformidade e preserva-a na edição da Setorial", () => {
  const chamado = criar({ ...dados(), prioridade: "Alta" }, [], "Setorial");
  expect(chamado.prioridade).toBe("");
  expect(() => definirPrioridade(chamado, "Alta", "Setorial")).toThrow(
    /Conformidade/,
  );
  const definido = definirPrioridade(chamado, "Alta", "Conformidade");
  expect(definido.prioridade).toBe("Alta");
  expect(definido.historico.at(-1)?.acao).toBe("Prioridade definida");
  const editado = editarSolicitacao(
    definido,
    { ...dados(), prioridade: "Baixa" },
    "Setorial",
    [],
  );
  expect(editado.prioridade).toBe("Alta");
  salvar([chamado]);
  expect(carregar().chamados[0].prioridade).toBe("");
});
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
  expect(chamado.situacao).toBe("Corrigido");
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
  expect(chamados).toHaveLength(SITUACOES.length + 4);
  expect(new Set(chamados.map((c) => c.situacao))).toEqual(new Set(SITUACOES));
  expect(chamados.filter((c) => c.situacao === "Aberto")).toHaveLength(5);
  expect(new Set(chamados.map((c) => c.protocolo)).size).toBe(chamados.length);
  const esperadas: Record<string, Partial<Record<string, string[]>>> = {
    Aberto: { Setorial: ["cancelar"], Conformidade: ["analisar"] },

    "Em Analise": { Conformidade: ["complementar", "encaminhar", "concluir"] },
    "Aguardando Setorial": { Setorial: ["responder", "cancelar"] },
    "Encaminhado a Folha": { "Folha de Pagamento": ["atender"] },
    "Em Atendimento": { "Folha de Pagamento": ["validar"] },

    Corrigido: { Conformidade: ["concluir", "devolver"] },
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
  expect(migrados).toHaveLength(SITUACOES.length + 4);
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
  expect(carregar().chamados).toHaveLength(SITUACOES.length + 4);
  expect(
    carregar().chamados.some(
      (c) => c.id === aberto.id && c.situacao === "Aberto",
    ),
  ).toBe(false);
});

it("adapta prioridades antigas preservando os demais dados", () => {
  const alta = criar({ ...dados(), prioridade: "Alta" }, [], "Conformidade");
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
    ["Aguardando valida\u00e7\u00e3o", "Corrigido"],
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
