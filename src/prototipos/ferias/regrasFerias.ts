export interface PeriodoComSaldo { inicio: string; fim: string; saldo: number }

export function selecionarPeriodoMaisAntigo(periodos: PeriodoComSaldo[]) {
  return [...periodos].filter(p => p.saldo > 0).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
}

/** RN022 — lotação em unidade escolar (escola estadual, EE, unidade escolar). Sem lotação
 * informada, assume-se que o professor da SEDUC está em unidade escolar. */
export function lotadoEmUnidadeEscolar(setor?: string): boolean {
  if (setor === undefined) return true;
  return /escola|unidade escolar|^EE\b|\bE\.E\./i.test(setor);
}

/** RN022 — Professor da Educação Básica (SEDUC) em exercício em unidade escolar: só 15 e 30 dias,
 * conforme o calendário escolar (Dec. 656/2020, art. 27). Fora da unidade escolar, segue a regra geral. */
export function ehProfessorEducacaoBasicaEmEscola(orgao = '', cargo = '', setor?: string): boolean {
  return /SEDUC/i.test(orgao) && /professor|docente/i.test(cargo) && lotadoEmUnidadeEscolar(setor);
}

/** US302 RN007 — saldo remanescente após o lançamento (Lote e Coletiva).
 * Regra geral: 0 ou, no mínimo, 10 dias (para ainda caber um dos padrões de parcelamento).
 * Professor em regência e docente UNEMAT em unidade universitária (calendário escolar/acadêmico):
 * somente 0, 15 ou 30 dias. */
export function saldoRemanescenteValido(saldoRemanescente: number, seguePadraoCalendario = false): boolean {
  if (saldoRemanescente < 0) return false;
  if (saldoRemanescente === 0) return true;
  return seguePadraoCalendario
    ? saldoRemanescente === 15 || saldoRemanescente === 30
    : saldoRemanescente >= 10;
}

/** Professor em regência (SEDUC, em escola) ou docente da UNEMAT em unidade universitária: segue o
 * calendário escolar/acadêmico e usa a regra 0, 15 ou 30. Servidor de apoio lotado em escola NÃO
 * entra aqui (cargo precisa ser de professor/docente). */
export function seguePadraoCalendario(situacaoLotacao?: string, cargo = ''): boolean {
  if (!/professor|docente/i.test(cargo)) return false;
  return situacaoLotacao === 'Em escola' || situacaoLotacao === 'Em unidade universitária';
}

/** Durações do Lote (10/15/20/30) que ainda podem ser marcadas dado o saldo que sobra (US302 RN007). */
export function duracoesPermitidasLote(saldoRestante: number, seguePadraoCalendarioRegra = false): number[] {
  return [30, 20, 15, 10].filter(
    (dias) => dias <= saldoRestante && saldoRemanescenteValido(saldoRestante - dias, seguePadraoCalendarioRegra),
  );
}

/** US302 RN007 — docente da UNEMAT lotado em unidade universitária (câmpus, faculdade ou unidade
 * acadêmica): segue o calendário acadêmico e usa a sobra 0, 15 ou 30. */
export function ehDocenteUnematEmUnidadeUniversitaria(orgao = '', cargo = '', setor?: string): boolean {
  return /UNEMAT/i.test(orgao)
    && /professor|docente/i.test(cargo)
    && !!setor
    && /c[âa]mpus|faculdade|unidade (acad[êe]mica|universit[áa]ria)/i.test(setor);
}

/** Durações oferecidas na Individual (e na edição). O saldo remanescente após a duração segue a
 * US302 RN007: 0 ou, no mínimo, 10 dias; para professor em regência (SEDUC, unidade escolar) e
 * docente UNEMAT em unidade universitária, somente 0, 15 ou 30. O professor da Educação Básica em
 * unidade escolar continua limitado a 15 e 30 dias (US303 CA05, RN022). */
export function duracoesPermitidas(saldo: number, orgao = '', cargo = '', setor?: string) {
  const professorEmEscola = ehProfessorEducacaoBasicaEmEscola(orgao, cargo, setor);
  const seguePadraoCalendarioRegra = professorEmEscola || ehDocenteUnematEmUnidadeUniversitaria(orgao, cargo, setor);
  return (professorEmEscola ? [30, 15] : [30, 20, 15, 10])
    .filter(dias => dias <= saldo && saldoRemanescenteValido(saldo - dias, seguePadraoCalendarioRegra));
}

// Calendário do protótipo. Em produção, estas datas vêm do calendário da folha.
// Regra geral de fechamento: dia 15; em dezembro, antecipado para o dia 5 (fechamento
// antecipado da folha de fim de ano) — ambos sobrepostos pelo calendário manual, se configurado.
function diaPadraoFechamento(mesChave: string) {
  return mesChave.endsWith('-12') ? '05' : '15';
}

export function prazoFechamentoFolha(hoje: string, calendario: Record<string, string> = {}) {
  const mes = hoje.slice(0, 7);
  const fechamento = calendario[mes] ?? `${mes}-${diaPadraoFechamento(mes)}`;
  if (hoje <= fechamento) return fechamento;
  const proximo = new Date(`${mes}-01T12:00:00Z`);
  proximo.setUTCMonth(proximo.getUTCMonth() + 1);
  const chave = proximo.toISOString().slice(0, 7);
  return calendario[chave] ?? `${chave}-${diaPadraoFechamento(chave)}`;
}
