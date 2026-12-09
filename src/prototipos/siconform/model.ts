export const USUARIO_SICONFORM_LOGADO: { nome: string; orgao?: string } = {
  nome: "ROBERTO JUNIOR",
};
export const AREAS = [
  "Setorial",
  "Conformidade",
  "Folha de Pagamento",
] as const;
export type Area = (typeof AREAS)[number];
export const SITUACOES = [
  "Aberto",
  "Em Analise",
  "Aguardando Setorial",
  "Encaminhado a Folha",
  "Em Atendimento",
  "Corrigido",
  "Concluido",
  "Cancelado",
] as const;
export type Situacao = (typeof SITUACOES)[number];
export function normalizarSituacao(valor: unknown): Situacao | undefined {
  if (typeof valor !== "string") return undefined;
  const anteriores: Record<string, Situacao> = {
    Corrigdo: "Corrigido",
    "Em aberto": "Aberto",
    Aberto: "Aberto",
    "Em análise": "Em Analise",
    "Encaminhado à Folha": "Encaminhado a Folha",
    "Em atendimento": "Em Atendimento",
    Concluído: "Concluido",
    "Aguardando validação": "Corrigido",
  };
  return (
    anteriores[valor] ??
    (SITUACOES.includes(valor as Situacao) ? (valor as Situacao) : undefined)
  );
}
export const PRIORIDADES = ["Alta", "Média", "Baixa"] as const;
export type Prioridade = (typeof PRIORIDADES)[number] | "";
export function normalizarPrioridade(valor: string): Prioridade {
  if (valor === "") return "";
  const chave = String(valor ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (chave === "alta" || chave === "urgente") return "Alta";
  if (chave === "baixa") return "Baixa";
  return "Média";
}
export interface Anexo {
  nome: string;
  dados: string;
  tamanho: number;
}
export interface Interacao {
  id: string;
  data: string;
  area: Area;
  destino?: Area;
  autor: string;
  acao: string;
  mensagem: string;
  anexos: Anexo[];
}
export interface DadosChamado {
  assunto: string;
  tipo: string;
  prioridade: Prioridade;
  solicitante: string;
  orgao: string;
  numeroFolha: string;
  nomeFolha: string;
  competencia: string;
  escopo: "CPF" | "Grupo de eleitos" | "Toda a folha";
  cpf: string;
  matricula: string;
  numeroVinculo: string;
  grupoEleitos: string;
  descricao: string;
}
export interface Chamado extends DadosChamado {
  id: string;
  protocolo: string;
  situacao: Situacao;
  responsavel: Area;
  criadoEm: string;
  atualizadoEm: string;
  historico: Interacao[];
}
export function pertenceAoUsuario(
  chamado: Chamado,
  usuario = USUARIO_SICONFORM_LOGADO,
): boolean {
  const normalizar = (valor: string) =>
    valor.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
  return (
    normalizar(chamado.solicitante) === normalizar(usuario.nome) ||
    Boolean(
      usuario.orgao?.trim() &&
      normalizar(chamado.orgao) === normalizar(usuario.orgao),
    )
  );
}
export const STORAGE = "sigep.siconform.chamados.v1";
export const vazio = (): DadosChamado => ({
  assunto: "",
  tipo: "Ajuste de folha",
  prioridade: "",
  solicitante: "",
  orgao: "",
  numeroFolha: "",
  nomeFolha: "",
  competencia: "",
  escopo: "CPF",
  cpf: "",
  matricula: "",
  numeroVinculo: "",
  grupoEleitos: "",
  descricao: "",
});
export const encerrado = (chamado: Chamado) =>
  ["Concluido", "Cancelado"].includes(chamado.situacao);
export function validar(dados: DadosChamado): string | undefined {
  if (dados.prioridade && !PRIORIDADES.includes(dados.prioridade))
    return "Selecione uma prioridade válida.";
  if (
    ![
      dados.tipo,
      dados.assunto,
      dados.solicitante,
      dados.orgao,
      dados.numeroFolha,
      dados.nomeFolha,
      dados.descricao,
    ].every((v) => v.trim())
  )
    return "Preencha os campos obrigatórios.";
  if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(dados.competencia))
    return "Informe a competência no formato MM/AAAA.";
  if (dados.escopo === "CPF" && dados.cpf.replace(/\D/g, "").length !== 11)
    return "Informe o CPF com 11 dígitos.";
  if (
    dados.escopo === "CPF" &&
    dados.matricula.trim() &&
    !dados.numeroVinculo.trim()
  )
    return "Informe o número do vínculo quando a matrícula estiver preenchida.";
  if (dados.escopo === "Grupo de eleitos" && !dados.grupoEleitos.trim())
    return "Informe o grupo de eleitos.";
  if (dados.assunto.length > 150 || dados.descricao.length > 5000)
    return "Use até 150 caracteres no assunto e 5.000 na descrição.";
}
export function criar(
  dados: DadosChamado,
  atuais: Chamado[],
  area: Area,
  agora = new Date().toISOString(),
  anexos: Anexo[] = [],
  destino: "Setorial" | "Folha de Pagamento" = "Folha de Pagamento",
): Chamado {
  const erro = validar(dados);
  if (erro) throw new Error(erro);
  if (
    area === "Conformidade" &&
    !["Setorial", "Folha de Pagamento"].includes(destino)
  )
    throw new Error("Selecione Setorial ou Folha de Pagamento como destino.");
  if (area !== "Setorial" && area !== "Conformidade")
    throw new Error(
      "A abertura da solicitação é realizada pela Setorial ou Conformidade.",
    );
  const ano = new Intl.DateTimeFormat("pt-BR", {
    year: "numeric",
    timeZone: "America/Cuiaba",
  }).format(new Date(agora));
  const sequencia =
    Math.max(
      0,
      ...atuais
        .filter((c) => c.protocolo.startsWith(`SC-${ano}-`))
        .map((c) => Number(c.protocolo.split("-").at(-1)) || 0),
    ) + 1;
  const limpos = Object.fromEntries(
    Object.entries(dados).map(([k, v]) => [k, v.trim()]),
  ) as unknown as DadosChamado;
  if (limpos.escopo !== "CPF") {
    limpos.cpf = "";
    limpos.matricula = "";
    limpos.numeroVinculo = "";
  }
  if (limpos.escopo !== "Grupo de eleitos") limpos.grupoEleitos = "";
  return {
    ...limpos,
    prioridade: area === "Conformidade" ? limpos.prioridade : "",
    id: crypto.randomUUID(),
    protocolo: `SC-${ano}-${String(sequencia).padStart(4, "0")}`,
    situacao:
      area === "Conformidade"
        ? destino === "Setorial"
          ? "Aguardando Setorial"
          : "Encaminhado a Folha"
        : "Aberto",
    responsavel: area === "Conformidade" ? destino : "Conformidade",
    criadoEm: agora,
    atualizadoEm: agora,
    historico: [
      {
        id: crypto.randomUUID(),
        data: agora,
        area,
        autor: limpos.solicitante,
        acao: "Solicitação aberta",
        destino: area === "Conformidade" ? destino : "Conformidade",
        mensagem: limpos.descricao,
        anexos,
      },
      ...(area === "Conformidade"
        ? [
            {
              id: crypto.randomUUID(),
              data: agora,
              area,
              autor: limpos.solicitante,
              acao:
                destino === "Setorial"
                  ? "Solicitar complemento"
                  : "Encaminhar à Folha",
              destino,
              mensagem: limpos.descricao,
              anexos: [],
            },
          ]
        : []),
    ],
  };
}
export const ACOES = {
  analisar: {
    rotulo: "Iniciar análise",
    area: "Conformidade",
    de: ["Aberto"],
    para: "Em Analise",
    destino: "Conformidade",
  },
  complementar: {
    rotulo: "Solicitar complemento",
    area: "Conformidade",
    de: ["Em Analise"],
    para: "Aguardando Setorial",
    destino: "Setorial",
  },
  responder: {
    rotulo: "Enviar complemento",
    area: "Setorial",
    de: ["Aguardando Setorial"],
    para: "Em Analise",
    destino: "Conformidade",
  },
  encaminhar: {
    rotulo: "Encaminhar à Folha",
    area: "Conformidade",
    de: ["Em Analise"],
    para: "Encaminhado a Folha",
    destino: "Folha de Pagamento",
  },
  atender: {
    rotulo: "Iniciar atendimento",
    area: "Folha de Pagamento",
    de: ["Encaminhado a Folha"],
    para: "Em Atendimento",
    destino: "Folha de Pagamento",
  },
  validar: {
    rotulo: "Enviar para validação",
    area: "Folha de Pagamento",
    de: ["Em Atendimento"],
    para: "Corrigido",
    destino: "Conformidade",
  },
  concluir: {
    rotulo: "Concluir solicitação",
    area: "Conformidade",
    de: ["Em Analise", "Corrigido"],
    para: "Concluido",
    destino: "Conformidade",
  },
  devolver: {
    rotulo: "Devolver à Folha",
    area: "Conformidade",
    de: ["Corrigido"],
    para: "Encaminhado a Folha",
    destino: "Folha de Pagamento",
  },
  cancelar: {
    rotulo: "Cancelar solicitação",
    area: "Setorial",
    de: ["Aberto", "Aguardando Setorial"],
    para: "Cancelado",
    destino: "Setorial",
  },
} as const;
export type Acao = keyof typeof ACOES;
export function acoesPermitidas(chamado: Chamado, area: Area): Acao[] {
  return (Object.keys(ACOES) as Acao[]).filter(
    (acao) =>
      ACOES[acao].area === area &&
      (ACOES[acao].de as readonly string[]).includes(chamado.situacao),
  );
}
export function movimentar(
  chamado: Chamado,
  area: Area,
  autor: string,
  mensagem: string,
  acao?: Acao,
  anexos: Anexo[] = [],
  agora = new Date().toISOString(),
): Chamado {
  if (encerrado(chamado))
    throw new Error(
      "Esta solicitação está encerrada e disponível apenas para consulta.",
    );
  if (!autor.trim() || (acao !== "analisar" && !mensagem.trim()))
    throw new Error("Informe seu nome e a mensagem ou parecer.");
  if (mensagem.length > 5000)
    throw new Error("Use até 5.000 caracteres na mensagem.");
  if (!acao && area !== chamado.responsavel)
    throw new Error(
      "Somente a área responsável atual pode registrar mensagens nesta solicitação.",
    );
  if (acao && !acoesPermitidas(chamado, area).includes(acao))
    throw new Error(
      "Esta ação não está disponível para a área e situação atuais.",
    );
  const regra = acao ? ACOES[acao] : undefined;
  return {
    ...chamado,
    situacao: regra?.para ?? chamado.situacao,
    responsavel: regra?.destino ?? chamado.responsavel,
    atualizadoEm: agora,
    historico: [
      ...chamado.historico,
      {
        id: crypto.randomUUID(),
        data: agora,
        area,
        autor: autor.trim(),
        acao: regra?.rotulo ?? "Mensagem registrada",
        mensagem: mensagem.trim(),
        anexos,
      },
    ],
  };
}
export function salvar(chamados: Chamado[]) {
  localStorage.setItem(
    STORAGE,
    JSON.stringify(
      chamados.map((c) => ({
        ...c,
        prioridade: normalizarPrioridade(c.prioridade),
      })),
    ),
  );
}
export function carregar(): { chamados: Chamado[]; erro?: string } {
  try {
    const texto = localStorage.getItem(STORAGE);
    if (texto === null) {
      const iniciais = exemplos();
      iniciais.push(exemploComDocumento(iniciais));
      return {
        chamados: [...iniciais, ...exemplosAbertos(iniciais)].sort((a, b) =>
          b.criadoEm.localeCompare(a.criadoEm),
        ),
      };
    }
    const lidos: unknown = JSON.parse(texto);
    const dados: unknown = Array.isArray(lidos)
      ? lidos.map((c) =>
          c && typeof c === "object"
            ? { ...c, situacao: normalizarSituacao(c.situacao) ?? c.situacao }
            : c,
        )
      : lidos;
    if (
      !Array.isArray(dados) ||
      !dados.every(
        (c) =>
          c &&
          typeof c.id === "string" &&
          typeof c.protocolo === "string" &&
          typeof c.assunto === "string" &&
          typeof c.criadoEm === "string" &&
          typeof c.atualizadoEm === "string" &&
          typeof c.orgao === "string" &&
          typeof c.solicitante === "string" &&
          typeof c.numeroFolha === "string" &&
          typeof c.nomeFolha === "string" &&
          typeof c.competencia === "string" &&
          AREAS.includes(c.responsavel) &&
          SITUACOES.includes(c.situacao) &&
          Array.isArray(c.historico) &&
          c.historico.every(
            (i: Interacao) =>
              i &&
              typeof i.mensagem === "string" &&
              typeof i.data === "string" &&
              Array.isArray(i.anexos),
          ),
      )
    )
      throw new Error();
    const normalizados: Chamado[] = dados.map((c) => ({
      ...c,
      situacao:
        c.situacao === "Em Analise" &&
        c.responsavel === "Conformidade" &&
        [...c.historico]
          .reverse()
          .find((item: Interacao) =>
            [
              "Iniciar análise",
              "Enviar complemento",
              "Enviar para validação",
            ].includes(item.acao),
          )?.acao === "Enviar para validação"
          ? "Corrigido"
          : c.situacao,
      prioridade: normalizarPrioridade(c.prioridade),
    }));
    const migracao = STORAGE + ".cenarios-v2";
    const exemploAnterior = normalizados.some((c) =>
      [
        "Orientação sobre competência de pagamento",
        "Conferência do auxílio transporte",
        "Revisão de lançamento na folha complementar",
      ].includes(c.assunto),
    );
    if (
      normalizados.length &&
      exemploAnterior &&
      localStorage.getItem(migracao) !== "1"
    ) {
      const atualizados = [...normalizados, ...exemplos(normalizados)];
      atualizados.push(...exemplosAbertos(atualizados));
      salvar(atualizados);
      localStorage.setItem(migracao, "1");
      return { chamados: atualizados };
    }
    if (
      exemploAnterior &&
      localStorage.getItem(STORAGE + ".abertos-v2") !== "1"
    ) {
      const atualizados = [...normalizados, ...exemplosAbertos(normalizados)];
      salvar(atualizados);
      localStorage.setItem(STORAGE + ".abertos-v2", "1");
      return { chamados: atualizados };
    }
    if (normalizados.length && !localStorage.getItem(STORAGE + ".documento-demo-v1")) {
      const atualizados = [exemploComDocumento(normalizados), ...normalizados];
      salvar(atualizados);
      localStorage.setItem(STORAGE + ".documento-demo-v1", "1");
      return { chamados: atualizados };
    }
    return { chamados: normalizados };
  } catch {
    return {
      chamados: [],
      erro: "Não foi possível carregar as solicitações. Os dados salvos foram preservados. Recarregue a página para tentar novamente.",
    };
  }
}
function exemplos(atuais: Chamado[] = []): Chamado[] {
  const base = {
    ...vazio(),
    solicitante: "Mariana Souza",
    orgao: "SEPLAG",
    numeroFolha: "1",
    nomeFolha: "Folha normal — Dezembro/2026",
    competencia: "12/2026",
    escopo: "Grupo de eleitos" as const,
    grupoEleitos: "Grupo de Ativos",
  };
  const cenarios: {
    situacao: Situacao;
    assunto: string;
    descricao: string;
    caminho: Acao[];
    prioridade?: Prioridade;
  }[] = [
    {
      situacao: "Aberto",
      assunto: "Orientação sobre competência de pagamento",
      descricao:
        "Solicito orientação sobre a competência de pagamento a informar para o grupo de eleitos.",
      caminho: [],
      prioridade: "Baixa",
    },
    {
      situacao: "Em Analise",
      assunto: "Conferência do auxílio transporte",
      descricao:
        "Solicito análise do auxílio transporte dos integrantes do grupo informado. Valor de referência indicado: R$ 220,54.",
      caminho: ["analisar"],
    },
    {
      situacao: "Aguardando Setorial",
      assunto: "Complemento de informações dos vínculos",
      descricao:
        "Solicito conferir a identificação e o período de exercício dos vínculos do grupo informado.",
      caminho: ["analisar", "complementar"],
    },
    {
      situacao: "Encaminhado a Folha",
      assunto: "Revisão de lançamento na folha complementar",
      descricao:
        "Solicito revisar os lançamentos do grupo e confirmar o período considerado.",
      caminho: ["analisar", "encaminhar"],
      prioridade: "Alta",
    },
    {
      situacao: "Em Atendimento",
      assunto: "Correção de desconto na folha",
      descricao:
        "Solicito revisar o desconto lançado para os integrantes do grupo informado.",
      caminho: ["analisar", "encaminhar", "atender"],
      prioridade: "Alta",
    },

    {
      situacao: "Corrigido",
      assunto: "Validação de correção da folha",
      descricao: "Conferir o ajuste realizado pela Folha de Pagamento.",
      caminho: ["analisar", "encaminhar", "atender", "validar"],
    },
    {
      situacao: "Concluido",
      assunto: "Regularização de rubrica de pagamento",
      descricao:
        "Solicito conferir e regularizar a rubrica de pagamento do grupo de eleitos.",
      caminho: ["analisar", "encaminhar", "atender", "validar", "concluir"],
    },
    {
      situacao: "Cancelado",
      assunto: "Solicitação duplicada de conferência de folha",
      descricao: "Solicitação de conferência da folha aberta em duplicidade.",
      caminho: ["cancelar"],
    },
  ];
  const mensagens: Record<Acao, string> = {
    analisar: "Documentação recebida. Iniciada a conferência dos parâmetros.",
    complementar:
      "Informe a relação dos vínculos e confirme o período de exercício para continuidade da análise.",
    responder: "Encaminho as informações complementares solicitadas.",
    encaminhar:
      "Encaminho à Folha de Pagamento para conferência dos lançamentos e providências.",
    atender:
      "Atendimento iniciado pela Folha de Pagamento. Os lançamentos estão em verificação.",
    validar:
      "Ajuste realizado. Encaminho o resultado à Conformidade para validação.",
    devolver: "Devolvo à Folha para revisar o ajuste informado.",
    concluir: "Conferência realizada e ajuste validado. Solicitação concluída.",
    cancelar:
      "Solicitação cancelada pela Setorial por duplicidade. A solicitação original permanece em atendimento.",
  };
  const novos: Chamado[] = [];
  for (const [indice, cenario] of cenarios.entries()) {
    if (atuais.some((c) => c.situacao === cenario.situacao)) continue;
    const abertura = new Date(Date.UTC(2026, 11, 1, 12, indice * 10));
    let chamado = criar(
      {
        ...base,
        assunto: cenario.assunto,
        descricao: cenario.descricao,
        prioridade: cenario.prioridade ?? "Média",
      },
      [...atuais, ...novos],
      "Setorial",
      abertura.toISOString(),
    );
    chamado.prioridade = cenario.prioridade ?? "Média";
    cenario.caminho.forEach((acao, etapa) => {
      const area = ACOES[acao].area;
      chamado = movimentar(
        chamado,
        area,
        area === "Setorial" ? base.solicitante : "Equipe de " + area,
        mensagens[acao],
        acao,
        [],
        new Date(abertura.getTime() + (etapa + 1) * 3600000).toISOString(),
      );
    });
    novos.push(chamado);
  }
  return novos;
}

function exemplosAbertos(atuais: Chamado[]): Chamado[] {
  const novos: Chamado[] = [];
  const assuntos = [
    "Conferência de adicional noturno",
    "Revisão de desconto previdenciário",
    "Ajuste de auxílio alimentação",
    "Conferência de pagamento complementar",
  ];
  assuntos.forEach((assunto, indice) => {
    if (atuais.some((c) => c.assunto === assunto)) return;
    novos.push(
      criar(
        {
          ...vazio(),
          assunto,
          solicitante: [
            "Ana Ribeiro",
            "Carlos Silva",
            "Mariana Souza",
            USUARIO_SICONFORM_LOGADO.nome,
          ][indice],
          orgao: "SEPLAG",
          numeroFolha: "1",
          nomeFolha: "Folha normal",
          competencia: "12/2026",
          escopo: "Toda a folha",
          descricao: `Solicito verificar os lançamentos da folha: ${assunto}.`,
          prioridade: PRIORIDADES[indice % PRIORIDADES.length],
        },
        [...atuais, ...novos],
        "Setorial",
        new Date(
          Date.UTC(2026, 11, indice === 3 ? 7 : 4, 12, indice * 10),
        ).toISOString(),
      ),
    );
  });
  return novos.map((item, indice) => ({
    ...item,
    prioridade: PRIORIDADES[indice % PRIORIDADES.length],
  }));
}

export function podeAlterarSolicitacao(chamado: Chamado): boolean {
  return (
    chamado.situacao === "Aberto" &&
    !chamado.historico.some(
      (item) =>
        item.area === "Conformidade" &&
        [
          "Iniciar análise",
          "Encaminhar à Folha",
          "Concluir solicitação",
        ].includes(item.acao),
    )
  );
}
export function editarSolicitacao(
  chamado: Chamado,
  dados: DadosChamado,
  area: Area,
  anexos: Anexo[],
): Chamado {
  if (area !== "Setorial" || !podeAlterarSolicitacao(chamado))
    throw new Error("A solicitação já foi analisada e não pode ser editada.");
  const normalizado = criar(dados, [], area, chamado.criadoEm, anexos);
  const agora = new Date().toISOString();
  return {
    ...normalizado,
    prioridade: chamado.prioridade,
    id: chamado.id,
    protocolo: chamado.protocolo,
    criadoEm: chamado.criadoEm,
    atualizadoEm: agora,
    historico: [
      ...chamado.historico.map((item, i) =>
        i === 0 ? { ...item, anexos } : item,
      ),
      {
        id: crypto.randomUUID(),
        data: agora,
        area,
        autor: USUARIO_SICONFORM_LOGADO.nome,
        acao: "Solicitação editada",
        mensagem:
          "Dados da solicitação atualizados antes do início da análise.",
        anexos: [],
      },
    ],
  };
}

export function definirPrioridade(
  chamado: Chamado,
  prioridade: Prioridade,
  area: Area,
): Chamado {
  if (area !== "Conformidade" || encerrado(chamado))
    throw new Error(
      "Somente a Conformidade pode definir a prioridade de solicitações em andamento.",
    );
  if (!prioridade || !PRIORIDADES.includes(prioridade))
    throw new Error("Selecione uma prioridade válida.");
  if (prioridade === chamado.prioridade) return chamado;
  const agora = new Date().toISOString();
  return {
    ...chamado,
    prioridade,
    atualizadoEm: agora,
    historico: [
      ...chamado.historico,
      {
        id: crypto.randomUUID(),
        data: agora,
        area,
        autor: USUARIO_SICONFORM_LOGADO.nome,
        acao: "Prioridade definida",
        mensagem: `Prioridade alterada de ${chamado.prioridade || "A definir"} para ${prioridade}.`,
        anexos: [],
      },
    ],
  };
}

function exemploComDocumento(atuais: Chamado[]): Chamado {
  const conteudo = 'BT /F1 18 Tf 50 770 Td (Documento demonstrativo - SICONFORM) Tj 0 -36 Td /F1 12 Tf (Solicitacao de ajuste da folha de pagamento.) Tj 0 -24 Td (Arquivo ficticio para testar a visualizacao de anexos.) Tj ET';
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`.replaceAll('\n', '\n'),
  ];
  let pdf = '%PDF-1.4\n'.replaceAll('\n', '\n');
  const offsets = [0];
  objetos.forEach((objeto, indice) => { offsets.push(pdf.length); pdf += `${indice + 1} 0 obj\n${objeto}\nendobj\n`.replaceAll('\n', '\n'); });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`.replaceAll('\n', '\n');
  return criar({ ...vazio(), assunto: 'Demonstração de solicitação com documento anexado', solicitante: USUARIO_SICONFORM_LOGADO.nome, orgao: USUARIO_SICONFORM_LOGADO.orgao || 'SEPLAG', numeroFolha: '1', nomeFolha: 'Folha normal', competencia: '12/2026', escopo: 'Toda a folha', descricao: 'Registro demonstrativo para visualizar o PDF anexado no histórico da solicitação.' }, atuais, 'Setorial', undefined, [{ nome: 'documento-demonstrativo.pdf', dados: `data:application/pdf;base64,${btoa(pdf)}`, tamanho: pdf.length }]);
}