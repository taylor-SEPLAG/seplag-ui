import { ACOES, AREAS, encerrado, type Area, type Chamado } from "./model";

export const DIA_MS = 86400000;
export function diaCuiaba(data: string | number | Date): string {
  const valor = new Date(data);
  return Number.isFinite(valor.getTime())
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Cuiaba",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(valor)
    : "";
}
export function dataEncerramento(chamado: Chamado): string | undefined {
  if (!encerrado(chamado)) return;
  const acao =
    chamado.situacao === "Concluido"
      ? ACOES.concluir.rotulo
      : ACOES.cancelar.rotulo;
  return (
    [...chamado.historico]
      .filter(
        (evento) =>
          (evento.acao === acao ||
            evento.acao === acao.replace("solicitação", "chamado")) &&
          Number.isFinite(Date.parse(evento.data)),
      )
      .sort((a, b) => b.data.localeCompare(a.data))[0]?.data ??
    (Number.isFinite(Date.parse(chamado.atualizadoEm))
      ? chamado.atualizadoEm
      : undefined)
  );
}
export function primeiraResposta(chamado: Chamado): number | undefined {
  const abertura = chamado.historico.find((item) =>
    ["Solicitação aberta", "Chamado aberto"].includes(item.acao),
  );
  const inicio = Date.parse(chamado.criadoEm);
  const evento = [...chamado.historico]
    .sort((a, b) => a.data.localeCompare(b.data))
    .find(
      (item) =>
        Date.parse(item.data) > inicio &&
        ![
          "Solicitação aberta",
          "Chamado aberto",
          "Prioridade definida",
          "Solicitação editada",
        ].includes(item.acao) &&
        (item.area !== abertura?.area ||
          item.autor.trim().toLocaleLowerCase("pt-BR") !==
            chamado.solicitante.trim().toLocaleLowerCase("pt-BR")),
    );
  return evento ? Date.parse(evento.data) - inicio : undefined;
}
/** Soma as visitas de uma solicitação a cada área, inclusive retornos, sem confundir autoria com responsabilidade. */
export function permanenciaPorArea(
  chamado: Chamado,
  ate: number,
): Partial<Record<Area, number>> {
  const eventos = [...chamado.historico]
    .filter((item) => Number.isFinite(Date.parse(item.data)))
    .sort((a, b) => a.data.localeCompare(b.data));
  const abertura = eventos.find((item) =>
    ["Solicitação aberta", "Chamado aberto"].includes(item.acao),
  );
  let area: Area =
    abertura?.destino ??
    (abertura?.area === "Conformidade" ? "Folha de Pagamento" : "Conformidade");
  let cursor = Date.parse(chamado.criadoEm);
  const limite = Math.min(
    ate,
    Date.parse(dataEncerramento(chamado) ?? "") || ate,
  );
  if (!Number.isFinite(cursor) || limite < cursor) return {};
  const totais: Partial<Record<Area, number>> = {};
  const somar = (fim: number) => {
    if (fim > cursor) totais[area] = (totais[area] ?? 0) + fim - cursor;
    cursor = fim;
  };
  for (const evento of eventos) {
    const instante = Date.parse(evento.data);
    if (instante < cursor || instante > limite) continue;
    somar(instante);
    const regra = Object.values(ACOES).find(
      (item) => item.rotulo === evento.acao,
    );
    if (regra?.para === "Concluido" || regra?.para === "Cancelado")
      return totais;
    const destino = evento.destino ?? regra?.destino;
    if (destino && AREAS.includes(destino)) area = destino;
  }
  somar(limite);
  return totais;
}
export function formatarDuracao(ms?: number): string {
  if (ms === undefined || !Number.isFinite(ms)) return "—";
  if (ms < 60000) return "< 1min";
  const minutos = Math.round(ms / 60000);
  const dias = Math.floor(minutos / 1440),
    horas = Math.floor((minutos % 1440) / 60),
    resto = minutos % 60;
  return dias
    ? `${dias}d${horas ? ` ${horas}h` : ""}`
    : horas
      ? `${horas}h${resto ? ` ${resto}min` : ""}`
      : `${resto}min`;
}
