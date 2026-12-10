import { describe, it, expect } from "vitest";
import {
  v2Seed,
  v2Create,
  v2Version,
  v2CloseException,
  v2Applicable,
  v2Status,
  type V2Record,
} from "./v2Store";
const parent = () => structuredClone(v2Seed()[1]);
function add(base: V2Record) {
  const result = v2Create([base], {
    ...base,
    kind: "excecao",
    parentId: base.id,
    perfil: "Auditoria",
    local: "SEFAZ",
    inicio: "1900-01-01",
    fim: "2999-01-01",
  });
  if (!result.ok) throw Error(result.message);
  return result;
}
describe("Exceções vinculadas", () => {
  it("exige referência e herda identificação e vigência", () => {
    const base = parent();
    const result = add(base);
    expect(result.record.inicio).toBe(base.inicio);
    expect(result.record.fim).toBe(base.fim);
    expect(result.record.links).toEqual(base.links);
    expect(result.record.parentId).toBe(base.id);
    expect(v2Create([], { ...base, kind: "excecao" }).ok).toBe(false);
  });
  it("encerra apenas a exceção, registra justificativa e volta à principal", () => {
    const base = parent();
    const created = add(base);
    const result = v2CloseException(
      created.records,
      created.record.id,
      "2026-10-01",
      "Fim da necessidade",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const principal = result.records.find(item=>item.id===base.id)!;
    expect(principal.fim).toBe(base.fim);
    expect(principal.links).toEqual(base.links);
    expect(principal.events.at(-1)?.label).toBe("Exceção encerrada");
    expect(result.record.events.at(-1)?.detail).toContain("Fim da necessidade");
    expect(v2Status(result.record, "2026-10-01")).toBe("Encerrada");
    expect(
      v2Applicable(
        result.records,
        {
          cargoId: base.cargoId,
          jornada: base.jornada!,
          tipo: base.links[0].tipo,
          perfil: "Auditoria",
          local: "SEFAZ",
        },
        "2026-10-02",
      )?.id,
    ).toBe(base.id);
  });
  it("rejeita encerramento da principal e datas fora da vigência", () => {
    const base = parent();
    const created = add(base);
    expect(
      v2CloseException(created.records, base.id, "2026-10-01", "Motivo").ok,
    ).toBe(false);
    expect(
      v2CloseException(
        created.records,
        created.record.id,
        "1900-01-01",
        "Motivo",
      ).ok,
    ).toBe(false);
    expect(
      v2CloseException(created.records, created.record.id, "2026-10-01", " ")
        .ok,
    ).toBe(false);
  });
  it("transporta critérios e valores para a nova versão preservando a anterior", () => {
    const base = parent();
    const created = add(base);
    const result = v2Version(
      created.records,
      base.id,
      base.links.map((link) => link.tipo),
      {
        ...base,
        inicio: "2026-10-01",
        links: base.links.map((link) => ({ ...link, inicio: "2026-10-01" })),
      },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const carried = result.records.find(
      (item) => item.parentId === result.record.id,
    );
    expect(carried?.perfil).toBe(created.record.perfil);
    expect(carried?.matrix).toEqual(created.record.matrix);
    expect(carried?.inicio).toBe("2026-10-01");
    expect(
      result.records.find((item) => item.id === created.record.id)?.fim,
    ).toBe("2026-09-30");
  });
  it("não reativa exceção encerrada e respeita encerramento programado", () => {
    const base = parent();
    const created = add(base);
    for (const end of ["2026-09-30", "2026-11-30"]) {
      const closed = v2CloseException(
        created.records,
        created.record.id,
        end,
        "Programado",
      );
      if (!closed.ok) throw Error(closed.message);
      const result = v2Version(
        closed.records,
        base.id,
        base.links.map((link) => link.tipo),
        {
          ...base,
          inicio: "2026-10-01",
          links: base.links.map((link) => ({ ...link, inicio: "2026-10-01" })),
        },
      );
      if (!result.ok) throw Error(result.message);
      const carried = result.records.find(
        (item) => item.parentId === result.record.id,
      );
      if (end < "2026-10-01") expect(carried).toBeUndefined();
      else expect(carried?.fim).toBe(end);
    }
  });
});

