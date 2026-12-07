import { Dialog } from "primereact/dialog";
import { useState } from "react";
import { BotaoSeplag } from "@componentes/Botao";
import { ACOES, SITUACOES, type Acao, type Area, type Situacao } from "./model";
import "./fluxoCompleto.css";

const areas = [
  {
    nome: "Setorial",
    icone: "pi pi-users",
    cor: "azul",
    atribuicoes: [
      "Abre solicitações;",
      "Fornece informações;",
      "Responde aos pedidos de complemento.",
    ],
  },
  {
    nome: "Conformidade",
    icone: "pi pi-sliders-h",
    cor: "roxo",
    atribuicoes: [
      "Abre solicitações;",
      "Escolhe o destino ao qual a solicitação será encaminhada: Setorial ou Folha de Pagamento;",
      "Analisa as demandas e define a prioridade.",
    ],
  },
  {
    nome: "Folha de Pagamento",
    icone: "pi pi-database",
    cor: "verde",
    atribuicoes: [
      "Executa os ajustes encaminhados;",
      "Devolve o resultado para validação.",
    ],
  },
] as const;
const regras = [
  {
    icone: "pi pi-comments",
    texto: "Apenas a área responsável atual pode registrar mensagens.",
  },
  { icone: "pi pi-star", texto: "A Conformidade define a prioridade." },
  {
    icone: "pi pi-file-edit",
    texto:
      "O parecer é obrigatório nas movimentações, exceto em Iniciar análise.",
  },
  {
    icone: "pi pi-lock",
    texto: "Concluído e Cancelado ficam disponíveis somente para consulta.",
  },
  { icone: "pi pi-eye", texto: "O ícone de olho abre somente a visualização." },
  {
    icone: "pi pi-bell",
    texto:
      "Histórico e notificações acompanham as movimentações sem alterar a situação.",
  },
] as const;
const rotulosSituacoes: Record<Situacao, string> = {
  Aberto: "Aberto",
  "Em Analise": "Em Análise",
  "Aguardando Setorial": "Aguardando Setorial",
  "Encaminhado a Folha": "Encaminhado à Folha",
  "Em Atendimento": "Em Atendimento",
  Corrigido: "Corrigido",
  Concluido: "Concluído",
  Cancelado: "Cancelado",
};
const caminhosTransicoes: Partial<Record<`${Acao}:${Situacao}`, string>> = {
  "analisar:Aberto": "M250 229 H310",
  "complementar:Em Analise": "M430 200 V133",
  "responder:Aguardando Setorial": "M350 133 V200",
  "encaminhar:Em Analise": "M470 229 H530",
  "atender:Encaminhado a Folha": "M690 229 H750",
  "validar:Em Atendimento": "M910 229 H970",
  "concluir:Corrigido": "M1130 229 H1190",
  "concluir:Em Analise":
    "M470 215 H490 V56 Q490 40 506 40 H1254 Q1270 40 1270 56 V200",
  "devolver:Corrigido":
    "M1050 258 V274 Q1050 290 1034 290 H626 Q610 290 610 274 V258",
  "cancelar:Aberto": "M170 258 V343 Q170 359 186 359 H310",
  "cancelar:Aguardando Setorial":
    "M310 85 H24 Q8 85 8 101 V404 Q8 420 24 420 H374 Q390 420 390 404 V388",
};
function linhasDaArea(area: Area) {
  const grupos = new Map<Situacao, (typeof ACOES)[Acao][]>();
  for (const regra of Object.values(ACOES)) {
    if (regra.area !== area) continue;
    for (const de of regra.de)
      grupos.set(de, [...(grupos.get(de) ?? []), regra]);
  }
  const linhas: string[][] = [...grupos]
    .sort(([a], [b]) => SITUACOES.indexOf(a) - SITUACOES.indexOf(b))
    .map(([de, regras]) => [
      rotulosSituacoes[de],
      `${area === "Setorial" && de === "Aberto" ? "Editar ou excluir enquanto não houver análise da Conformidade; " : ""}${regras.map((regra) => regra.rotulo).join("; ")}.`,
      `${area === "Setorial" && de === "Aberto" ? "Permanece Aberto ou " : ""}${[...new Set(regras.map((regra) => rotulosSituacoes[regra.para]))].join("; ")}.`,
    ]);
  if (area !== "Conformidade")
    linhas.push([
      "Demais situações",
      "Visualizar a solicitação e consultar o histórico.",
      "Sem alteração.",
    ]);
  return linhas;
}
function DiagramaSituacoes({
  origem,
}: {
  origem: "Setorial" | "Conformidade";
}) {
  const pelaConformidade = origem === "Conformidade";
  const responsaveis = new Map(
    Object.values(ACOES).map((regra) => [
      rotulosSituacoes[regra.para],
      regra.destino,
    ]),
  );
  responsaveis.set("Aberto", "Conformidade");
  const transicoes = (
    Object.entries(ACOES) as [Acao, (typeof ACOES)[Acao]][]
  ).flatMap(([acao, regra]) =>
    regra.de
      .filter((de) => !pelaConformidade || de !== "Aberto")
      .map((de) => ({
        acao,
        de,
        para: regra.para,
        area: regra.area,
        rotulo: regra.rotulo,
        caminho: caminhosTransicoes[`${acao}:${de}`],
      })),
  );
  const nos = [
    {
      x: 90,
      y: 200,
      texto: pelaConformidade ? ["Abertura pela", "Conformidade"] : ["Aberto"],
      cor: pelaConformidade ? "origem" : "azul",
    },
    { x: 310, y: 200, texto: ["Em Análise"], cor: "roxo" },
    { x: 530, y: 200, texto: ["Encaminhado", "à Folha"], cor: "roxo" },
    { x: 750, y: 200, texto: ["Em Atendimento"], cor: "azul" },
    { x: 970, y: 200, texto: ["Corrigido"], cor: "verde" },
    { x: 1190, y: 200, texto: ["Concluído"], cor: "verde" },
    { x: 310, y: 75, texto: ["Aguardando", "Setorial"], cor: "ambar" },
    { x: 310, y: 330, texto: ["Cancelado"], cor: "vermelho" },
  ];
  return (
    <div
      className="sc-fluxo-diagrama-scroll"
      tabIndex={0}
      aria-label="Fluxo visual das situações; role horizontalmente em telas pequenas"
    >
      <svg
        className="sc-fluxo-diagrama"
        viewBox="0 0 1440 440"
        role="img"
        aria-labelledby="sc-fluxo-svg-titulo sc-fluxo-svg-descricao"
      >
        <title id="sc-fluxo-svg-titulo">
          Fluxo das situações da solicitação — abertura pela {origem}
        </title>
        <desc id="sc-fluxo-svg-descricao">
          O círculo inicial indica o início do fluxo. Os círculos duplos indicam
          seu fim, após Concluído ou Cancelado.
          {pelaConformidade
            ? "A Conformidade escolhe o destino na abertura: Setorial, com situação Aguardando Setorial, ou Folha de Pagamento, com situação Encaminhado à Folha. Não passa pela situação Aberto."
            : "A Setorial abre a solicitação na situação Aberto. A Conformidade inicia a análise e muda para Em Análise."}
          A Conformidade pode solicitar complemento à Setorial, encaminhar à
          Folha ou concluir. A Setorial responde e retorna para Em Análise. A
          Folha inicia atendimento e envia como Corrigido para validação. Em
          Corrigido, a Conformidade conclui ou devolve à Folha.
          {pelaConformidade
            ? "A Setorial pode cancelar em Aguardando Setorial."
            : "Somente a Setorial cancela, em Aberto ou Aguardando Setorial."}
        </desc>
        <defs>
          <marker
            id="sc-fluxo-seta"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path
              d="M1 1 L7 4 L1 7"
              fill="none"
              stroke="#1264d9"
              strokeWidth="1.5"
            />
          </marker>
          <marker
            id="sc-fluxo-seta-cancelar"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path
              d="M1 1 L7 4 L1 7"
              fill="none"
              stroke="#bd4050"
              strokeWidth="1.5"
            />
          </marker>
        </defs>
        {transicoes.map((transicao) => (
          <g
            key={`${transicao.acao}:${transicao.de}`}
            className={`sc-fluxo-conectores${transicao.acao === "cancelar" ? " sc-fluxo-conectores--cancelar" : ""}`}
            markerEnd={`url(#${transicao.acao === "cancelar" ? "sc-fluxo-seta-cancelar" : "sc-fluxo-seta"})`}
          >
            <path
              d={transicao.caminho}
              data-acao={transicao.acao}
              data-de={transicao.de}
              data-para={transicao.para}
            >
              <title>{`${rotulosSituacoes[transicao.de]} → ${rotulosSituacoes[transicao.para]}: ${transicao.rotulo} (${transicao.area})`}</title>
            </path>
          </g>
        ))}
        <g className="sc-fluxo-conectores" markerEnd="url(#sc-fluxo-seta)">
          <path d="M53 229 H90" />
          {pelaConformidade && (
            <>
              <path d="M170 200 V120 Q170 104 186 104 H310" />
              <path d="M170 258 V284 Q170 300 186 300 H508 Q520 300 520 284 V229 H530" />
            </>
          )}
          <path d="M1350 229 H1370" />
        </g>
        <g
          className="sc-fluxo-conectores sc-fluxo-conectores--cancelar"
          markerEnd="url(#sc-fluxo-seta-cancelar)"
        >
          <path d="M470 359 H530" />
        </g>
        <g className="sc-fluxo-legendas">
          <text x="850" y="26" textAnchor="middle">
            {ACOES.concluir.rotulo} · {ACOES.concluir.area}
          </text>
          <text x="830" y="279" textAnchor="middle">
            {ACOES.devolver.rotulo} · {ACOES.devolver.area}
          </text>
          <text x="325" y="173" textAnchor="end">
            {ACOES.responder.rotulo}
          </text>
          <text x="505" y="173">
            {ACOES.complementar.rotulo}
          </text>
          {!pelaConformidade && (
            <text x="150" y="318" textAnchor="end">
              Cancelar
            </text>
          )}
          {pelaConformidade && (
            <>
              <text x="235" y="124" textAnchor="middle">
                À Setorial
              </text>
              <text x="340" y="288" textAnchor="middle">
                À Folha de Pagamento
              </text>
            </>
          )}
          <text x="220" y="408" textAnchor="middle">
            Cancelar pela Setorial
          </text>
        </g>
        {nos.map((no) => (
          <g
            key={no.texto.join(" ")}
            className={`sc-fluxo-no sc-fluxo-no--${no.cor}`}
          >
            <rect x={no.x} y={no.y} width="160" height="58" rx="12" />
            {no.texto.map((linha, indice) => (
              <text
                key={linha}
                x={no.x + 80}
                y={
                  no.y +
                  (no.texto.length === 1
                    ? 25
                    : no.cor === "origem"
                      ? 24 + indice * 18
                      : 18 + indice * 16)
                }
                textAnchor="middle"
              >
                {linha}
              </text>
            ))}
            {no.cor !== "origem" && (
              <text
                className="sc-fluxo-no-responsavel"
                x={no.x + 80}
                y={no.y + 49}
                textAnchor="middle"
              >
                {no.cor === "vermelho" || no.texto[0] === "Concluído"
                  ? "Somente consulta"
                  : responsaveis.get(no.texto.join(" "))}
              </text>
            )}
          </g>
        ))}
        <g
          className="sc-fluxo-terminal sc-fluxo-terminal--inicio"
          data-terminal="inicio"
          aria-label="Início do fluxo"
        >
          <title>Início do fluxo</title>
          <circle cx="35" cy="229" r="17" />
          <text x="35" y="266" textAnchor="middle">
            Início
          </text>
        </g>
        <g
          className="sc-fluxo-terminal sc-fluxo-terminal--concluido"
          data-terminal="fim"
          aria-label="Fim do fluxo: concluído"
        >
          <title>Fim do fluxo após conclusão</title>
          <circle cx="1390" cy="229" r="17" />
          <circle cx="1390" cy="229" r="11" />
          <text x="1390" y="266" textAnchor="middle">
            Fim
          </text>
        </g>
        <g
          className="sc-fluxo-terminal sc-fluxo-terminal--cancelado"
          data-terminal="fim"
          aria-label="Fim do fluxo: cancelado"
        >
          <title>Fim do fluxo após cancelamento</title>
          <circle cx="550" cy="359" r="17" />
          <circle cx="550" cy="359" r="11" />
          <text x="550" y="396" textAnchor="middle">
            Fim
          </text>
        </g>
      </svg>
    </div>
  );
}
export function FluxoCompletoSiconform({
  visible,
  fechar,
}: {
  visible: boolean;
  fechar: () => void;
}) {
  const [origem, setOrigem] = useState<"Setorial" | "Conformidade">("Setorial");
  return (
    <Dialog
      visible={visible}
      onHide={fechar}
      modal
      blockScroll
      draggable={false}
      resizable={false}
      closeOnEscape
      className="sc-fluxo-modal"
      style={{ width: "min(1700px, 98vw)" }}
      aria-label="Entenda o fluxo completo do SICONFORME"
      header={
        <div className="sc-fluxo-modal-titulo">
          <span>
            <i className="pi pi-sitemap" aria-hidden="true" />
          </span>
          <div>
            <h2>Entenda o fluxo completo do SICONFORME</h2>
            <p>
              Veja como funciona o atendimento, o papel de cada área e o fluxo
              das situações.
            </p>
          </div>
        </div>
      }
      footer={
        <BotaoSeplag label="Fechar" icon="pi pi-times" onClick={fechar} />
      }
    >
      <div className="sc-fluxo-completo">
        <div className="sc-fluxo-areas">
          {areas.map((area) => (
            <article
              key={area.nome}
              className={`sc-fluxo-area sc-fluxo-tema--${area.cor}`}
            >
              <i className={area.icone} aria-hidden="true" />
              <div>
                <h3>{area.nome}</h3>
                <ul>
                  {area.atribuicoes.map((atribuicao) => (
                    <li key={atribuicao}>{atribuicao}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
        <section
          className="sc-fluxo-situacoes"
          aria-label="Fluxo das situações da solicitação"
        >
          <h3>
            <i className="pi pi-sitemap" aria-hidden="true" /> Fluxo das
            situações da solicitação
          </h3>
          <div
            className="sc-fluxo-origens"
            role="tablist"
            aria-label="Área de abertura da solicitação"
            onKeyDown={(evento) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(evento.key)
              )
                return;
              evento.preventDefault();
              const proxima =
                evento.key === "Home"
                  ? "Setorial"
                  : evento.key === "End"
                    ? "Conformidade"
                    : origem === "Setorial"
                      ? "Conformidade"
                      : "Setorial";
              setOrigem(proxima);
              document.getElementById(`sc-fluxo-aba-${proxima}`)?.focus();
            }}
          >
            {(["Setorial", "Conformidade"] as const).map((area) => (
              <button
                key={area}
                type="button"
                role="tab"
                id={`sc-fluxo-aba-${area}`}
                aria-selected={origem === area}
                tabIndex={origem === area ? 0 : -1}
                aria-controls={`sc-fluxo-painel-${area}`}
                onClick={() => setOrigem(area)}
              >
                <i
                  className={
                    area === "Setorial" ? "pi pi-users" : "pi pi-sliders-h"
                  }
                  aria-hidden="true"
                />{" "}
                Abertura pela {area}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            id={`sc-fluxo-painel-${origem}`}
            aria-labelledby={`sc-fluxo-aba-${origem}`}
          >
            <p className="sc-fluxo-origem-resumo">
              {origem === "Setorial"
                ? "A Setorial abre a solicitação como Aberto. A Conformidade recebe e inicia a análise."
                : "A Conformidade abre a solicitação e escolhe o destino: Setorial (Aguardando Setorial) ou Folha de Pagamento (Encaminhado à Folha)."}
            </p>
            <DiagramaSituacoes origem={origem} />
          </div>
        </section>
        <div className="sc-fluxo-tabelas">
          {areas.map((area) => (
            <section
              key={area.nome}
              className={`sc-fluxo-atuacao sc-fluxo-tema--${area.cor}`}
              aria-label={`Atuação da ${area.nome}`}
            >
              <h3>
                <i className={area.icone} aria-hidden="true" /> Atuação da{" "}
                {area.nome}
              </h3>
              <table aria-label={`Ações da ${area.nome}`}>
                <thead>
                  <tr>
                    <th>Situação</th>
                    <th>O que pode fazer</th>
                    <th>Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {linhasDaArea(area.nome).map(
                    ([situacao, acao, resultado]) => (
                      <tr key={situacao}>
                        <td>
                          <span className="sc-fluxo-situacao">{situacao}</span>
                        </td>
                        <td>
                          <ul className="sc-fluxo-lista-acoes">
                            {acao
                              .split(";")
                              .map((item) => item.trim())
                              .filter(Boolean)
                              .map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                          </ul>
                        </td>
                        <td>{resultado}</td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
              {area.nome === "Conformidade" && (
                <p className="sc-fluxo-observacao">
                  <i className="pi pi-info-circle" aria-hidden="true" /> Ao
                  abrir uma solicitação, a Conformidade escolhe o destino:
                  Setorial (Aguardando Setorial) ou Folha de Pagamento
                  (Encaminhado à Folha).
                </p>
              )}
            </section>
          ))}
        </div>
        <section className="sc-fluxo-regras" aria-label="Regras comuns">
          <h3>
            <i className="pi pi-shield" aria-hidden="true" /> Regras comuns
          </h3>
          <ul>
            {regras.map((regra) => (
              <li key={regra.texto}>
                <i className={regra.icone} aria-hidden="true" />
                <span>{regra.texto}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  );
}
