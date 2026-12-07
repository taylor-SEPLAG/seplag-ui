import { describe, expect, it } from "vitest";
import { criar, movimentar, vazio } from "./model";
import {
  filtrarNotificacoes,
  filtrosNotificacoesVazios,
  gerarNotificacoes,
  reunirNotificacoes,
} from "./notificationModel";

export function cenarioNotificacoes(nome = "ROBERTO JUNIOR") {
  let item = criar(
    {
      ...vazio(),
      solicitante: nome,
      orgao: "SEPLAG",
      assunto: "Ajuste complementar",
      numeroFolha: "1",
      nomeFolha: "Normal",
      competencia: "12/2026",
      escopo: "Toda a folha",
      descricao: "Conferir valores.",
    },
    [],
    "Setorial",
    "2026-12-01T12:00:00Z",
  );
  item = movimentar(
    item,
    "Conformidade",
    "Analista",
    "",
    "analisar",
    [],
    "2026-12-01T13:00:00Z",
  );
  item = movimentar(
    item,
    "Conformidade",
    "Analista",
    "Envie os comprovantes.",
    "complementar",
    [],
    "2026-12-01T14:00:00Z",
  );
  item = movimentar(
    item,
    "Setorial",
    nome,
    "Comprovantes enviados.",
    "responder",
    [],
    "2026-12-02T02:30:00Z",
  );
  item = movimentar(
    item,
    "Conformidade",
    "Analista",
    "Realizar ajuste.",
    "encaminhar",
    [],
    "2026-12-02T13:00:00Z",
  );
  item = movimentar(
    item,
    "Folha de Pagamento",
    "Atendente",
    "Em atendimento.",
    "atender",
    [],
    "2026-12-02T14:00:00Z",
  );
  item = movimentar(
    item,
    "Folha de Pagamento",
    "Atendente",
    "Ajuste realizado.",
    "validar",
    [],
    "2026-12-02T15:00:00Z",
  );
  return movimentar(
    item,
    "Conformidade",
    "Analista",
    "Ajuste validado.",
    "concluir",
    [],
    "2026-12-02T16:00:00Z",
  );
}
describe("notificações de movimentações reais", () => {
  it("notifica o destino escolhido na abertura pela Conformidade", () => {
    const base = cenarioNotificacoes();
    const chamado = criar(
      {
        ...vazio(),
        solicitante: base.solicitante,
        assunto: base.assunto,
        orgao: base.orgao,
        numeroFolha: base.numeroFolha,
        nomeFolha: base.nomeFolha,
        competencia: base.competencia,
        escopo: "Toda a folha",
        descricao: base.descricao,
      },
      [],
      "Conformidade",
      undefined,
      [],
      "Setorial",
    );
    const itens = gerarNotificacoes([chamado], { nome: "Outro usuário" });
    expect(itens).toHaveLength(2);
    expect(itens.every((item) => item.destino === "Setorial")).toBe(true);
  });
  it("mantém a mensagem e a origem reais, sem modificar o registro", () => {
    const chamado = cenarioNotificacoes();
    const antes = JSON.stringify(chamado);
    const itens = gerarNotificacoes([chamado], { nome: "ROBERTO JUNIOR" });
    expect(itens).toHaveLength(chamado.historico.length);
    expect(itens.at(-1)).toMatchObject({
      tipo: "conclusao",
      origem: "Conformidade",
      descricao: "Concluir solicitação. Ajuste validado.",
      solicitante: true,
    });
    expect(itens.find((item) => item.tipo === "devolucao")?.destino).toBe(
      "Setorial",
    );
    expect(JSON.stringify(chamado)).toBe(antes);
  });
  it("não duplica um evento recebido nos papéis de solicitante e área responsável", () => {
    const itens = gerarNotificacoes([cenarioNotificacoes()], {
      nome: "ROBERTO JUNIOR",
    });
    expect(reunirNotificacoes(itens, itens)).toHaveLength(itens.length);
  });
  it("limita outros órgãos quando há abrangência do usuário definida", () => {
    expect(
      gerarNotificacoes([cenarioNotificacoes("Ana")], {
        nome: "Roberto",
        orgao: "SEDUC",
      }),
    ).toEqual([]);
    expect(
      gerarNotificacoes([cenarioNotificacoes("Ana")], {
        nome: "Roberto",
        orgao: "SEPLAG",
      }).every((item) => !item.solicitante),
    ).toBe(true);
  });
  it("mantém notificações antigas e ordena por recebimento decrescente", () => {
    const itens = gerarNotificacoes([cenarioNotificacoes()], {
      nome: "ROBERTO JUNIOR",
    });
    const reunidos = reunirNotificacoes(itens, []);
    expect(reunidos[0].tipo).toBe("conclusao");
    expect(reunidos).toHaveLength(itens.length);
  });
  it("combina leitura, busca, tipo e datas no fuso de Cuiabá", () => {
    const itens = gerarNotificacoes([cenarioNotificacoes()], {
      nome: "ROBERTO JUNIOR",
    });
    const complemento = itens.find((item) =>
      item.descricao.includes("Comprovantes enviados"),
    )!;
    const filtros = {
      busca: "comprovantes",
      tipo: "complementacao",
      inicio: "2026-12-01",
      fim: "2026-12-01",
    };
    expect(filtrarNotificacoes(itens, [], "nao-lidas", filtros)).toEqual([
      complemento,
    ]);
    expect(
      filtrarNotificacoes(itens, [complemento.id], "nao-lidas", filtros),
    ).toEqual([]);
    expect(
      filtrarNotificacoes(itens, [complemento.id], "lidas", filtros),
    ).toEqual([complemento]);
    expect(
      filtrarNotificacoes(itens, [], "todas", {
        ...filtrosNotificacoesVazios,
        busca: itens[0].protocolo,
      }),
    ).toHaveLength(itens.length);
  });
});
