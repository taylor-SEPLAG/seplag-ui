import { expect, it } from 'vitest';
import { duracoesPermitidas, duracoesPermitidasLote, prazoFechamentoFolha, saldoRemanescenteValido, seguePadraoCalendario, selecionarPeriodoMaisAntigo } from './regrasFerias';
import { validarSolicitacaoRecesso, type SolicitacaoRecessoInput } from './validarSolicitacaoRecesso';

it('seleciona o mais antigo com saldo sem alterar a ordem da fonte', () => {
  const periodos = [{inicio:'2025-01-01',fim:'2025-12-31',saldo:30},{inicio:'2023-01-01',fim:'2023-12-31',saldo:0},{inicio:'2024-01-01',fim:'2024-12-31',saldo:20}];
  expect(selecionarPeriodoMaisAntigo(periodos)?.inicio).toBe('2024-01-01');
  expect(periodos[0].inicio).toBe('2025-01-01');
  expect(selecionarPeriodoMaisAntigo([])).toBeUndefined();
});

it('restringe professor SEDUC e bloqueia sobra de cinco dias', () => {
  expect(duracoesPermitidas(30,'SEDUC/MT','Professor')).toEqual([30,15]);
  expect(duracoesPermitidas(30,'SEDUC/MT','Técnico Administrativo')).toEqual([30,20,15,10]);
  expect(duracoesPermitidas(20)).toEqual([20,10]);
  expect(duracoesPermitidas(20,'SEDUC','Professor')).toEqual([]);
});

it('usa calendário mensal da folha, inclusive virada de ano', () => {
  expect(prazoFechamentoFolha('2026-10-15')).toBe('2026-10-15');
  expect(prazoFechamentoFolha('2026-10-16')).toBe('2026-11-15');
  expect(prazoFechamentoFolha('2026-12-20')).toBe('2027-01-15');
  expect(prazoFechamentoFolha('2026-10-16',{'2026-10':'2026-10-20'})).toBe('2026-10-20');
});

it('antecipa o fechamento de dezembro para o dia 5, salvo calendário manual', () => {
  expect(prazoFechamentoFolha('2026-12-05')).toBe('2026-12-05');
  expect(prazoFechamentoFolha('2026-12-06')).toBe('2027-01-15');
  expect(prazoFechamentoFolha('2026-12-06',{'2026-12':'2026-12-10'})).toBe('2026-12-10');
});

const base: SolicitacaoRecessoInput = {tipo_vinculo:'ESTAGIARIO',data_inicio_contrato:'2026-01-10',data_fim_contrato:'2028-01-09',data_solicitacao:'2026-01-20',data_inicio_recesso:'2026-07-10',quantidade_dias_solicitados:15,numero_parcela:1,saldo_dias_disponivel:15};
it('exige seis meses completos para estagiário e doze para residente', () => {
  expect(validarSolicitacaoRecesso({...base,data_inicio_recesso:'2026-07-09'}).erro_codigo).toBe('CARENCIA_PERIODO_AQUISITIVO');
  expect(validarSolicitacaoRecesso(base).sucesso).toBe(true);
  expect(validarSolicitacaoRecesso({...base,tipo_vinculo:'RESIDENTE',data_inicio_recesso:'2027-01-09'}).erro_codigo).toBe('CARENCIA_PERIODO_AQUISITIVO');
  expect(validarSolicitacaoRecesso({...base,tipo_vinculo:'RESIDENTE',data_inicio_recesso:'2027-01-10'}).sucesso).toBe(true);
});
it('rejeita durações fora dos blocos permitidos no recesso; estagiário pode deixar sobra de 5 dias', () => {
  // Residente e Estagiário usam os mesmos blocos fechados (10/15/20/30) — nenhum valor contínuo.
  expect(validarSolicitacaoRecesso({...base,quantidade_dias_solicitados:12}).erro_codigo).toBe('PARCELA_ABAIXO_DO_MINIMO');
  expect(validarSolicitacaoRecesso({...base,quantidade_dias_solicitados:3}).erro_codigo).toBe('PARCELA_ABAIXO_DO_MINIMO');
  // Estagiário: a sobra do saldo não é conferida (6 meses → 15 dias; 15 de 20 cadastrados é válido).
  expect(validarSolicitacaoRecesso({...base,saldo_dias_disponivel:20}).sucesso).toBe(true);
});

// US302 RN007 — saldo remanescente no Lote e na Coletiva.
it('regra geral: saldo remanescente 0 ou no mínimo 10 dias', () => {
  expect([0, 10, 11, 15, 20, 30].every((s) => saldoRemanescenteValido(s))).toBe(true);
  expect([1, 4, 5, 9, -5].some((s) => saldoRemanescenteValido(s))).toBe(false);
});

it('calendário escolar/acadêmico: saldo remanescente somente 0, 15 ou 30 dias', () => {
  expect([0, 15, 30].every((s) => saldoRemanescenteValido(s, true))).toBe(true);
  expect([5, 10, 20, 25].some((s) => saldoRemanescenteValido(s, true))).toBe(false);
});

it('identifica as lotações que seguem o calendário', () => {
  expect(seguePadraoCalendario('Em escola', 'Professor')).toBe(true);
  expect(seguePadraoCalendario('Em unidade universitária', 'Docente')).toBe(true);
  expect(seguePadraoCalendario('Em escola', 'Apoio')).toBe(false); // apoio em escola segue a regra geral
  expect(seguePadraoCalendario('Fora da escola', 'Professor')).toBe(false);
  expect(seguePadraoCalendario('Fora de unidade', 'Professor')).toBe(false);
  expect(seguePadraoCalendario(undefined, 'Professor')).toBe(false);
});

it('durações do Lote respeitam a RN007 (saldo restante 30, 20, 15 e 10)', () => {
  expect(duracoesPermitidasLote(30)).toEqual([30, 20, 15, 10]);
  expect(duracoesPermitidasLote(20)).toEqual([20, 10]);
  expect(duracoesPermitidasLote(15)).toEqual([15]);
  expect(duracoesPermitidasLote(10)).toEqual([10]);
  expect(duracoesPermitidasLote(12)).toEqual([]); // 12-10=2 sobra inválida
  expect(duracoesPermitidasLote(30, true)).toEqual([30, 15]);
  expect(duracoesPermitidasLote(20, true)).toEqual([20]); // 20-20=0; 15→5 e 10→10 não são 0/15/30
});

// Saldo 45 (professor em escola e docente UNEMAT em unidade universitária) na Coletiva: Julho (15),
// Janeiro (30) e Julho+Janeiro devem ficar todos liberados pela RN007 (sobra 30, 15 e 0).
it.each([
  ['professor Em escola', 'Em escola', 'Professor'],
  ['docente UNEMAT Em unidade universitária', 'Em unidade universitária', 'Docente'],
])('Coletiva, saldo 45 (%s): Julho, Janeiro e Julho+Janeiro ficam OK', (_nome, situacao, cargo) => {
  const calendario = seguePadraoCalendario(situacao, cargo);
  expect(calendario).toBe(true);
  expect(saldoRemanescenteValido(45 - 15, calendario)).toBe(true); // só Julho → sobra 30
  expect(saldoRemanescenteValido(45 - 30, calendario)).toBe(true); // só Janeiro → sobra 15
  expect(saldoRemanescenteValido(45 - 15 - 30, calendario)).toBe(true); // Julho+Janeiro → sobra 0
  expect(duracoesPermitidasLote(45, calendario)).toEqual(expect.arrayContaining([15, 30]));
  expect(duracoesPermitidasLote(30, calendario)).toContain(30); // Janeiro depois de Julho
  expect(duracoesPermitidasLote(15, calendario)).toContain(15); // Julho depois de Janeiro
});

// Individual e edição: duracoesPermitidas passa a usar a RN007.
it('Individual: sobra segue a RN007 (0 ou ≥ 10; 0, 15 ou 30 para professor em regência)', () => {
  expect(duracoesPermitidas(30, 'SEDUC/MT', 'Analista')).toEqual([30, 20, 15, 10]);
  expect(duracoesPermitidas(22, 'SEDUC/MT', 'Analista')).toEqual([10]); // 20→2 e 15→7 sobras inválidas
  expect(duracoesPermitidas(12, 'SEDUC/MT', 'Analista')).toEqual([]); // 10→2 sobra inválida
  expect(duracoesPermitidas(25, 'SEDUC/MT', 'Professor', 'Escola Estadual Marechal Rondon')).toEqual([]); // 15→10 não é 0/15/30
  expect(duracoesPermitidas(45, 'SEDUC/MT', 'Professor', 'Escola Estadual Marechal Rondon')).toEqual([30, 15]);
  expect(duracoesPermitidas(45, 'UNEMAT/MT', 'Docente', 'Câmpus Universitário de Sinop')).toEqual([30, 15]);
  expect(duracoesPermitidas(45, 'UNEMAT/MT', 'Analista', 'Câmpus Universitário de Sinop')).toEqual([30, 20, 15, 10]);
});

it('Recesso: Residente usa a regra geral (0 ou ≥ 10); Estagiário mantém a regra própria', () => {
  const residente = { ...base, tipo_vinculo: 'RESIDENTE' as const, data_inicio_recesso: '2027-01-10' };
  expect(validarSolicitacaoRecesso({ ...residente, saldo_dias_disponivel: 30, quantidade_dias_solicitados: 10 }).sucesso).toBe(true); // sobra 20
  expect(validarSolicitacaoRecesso({ ...residente, saldo_dias_disponivel: 22, quantidade_dias_solicitados: 10 }).sucesso).toBe(true); // sobra 12
  expect(validarSolicitacaoRecesso({ ...residente, saldo_dias_disponivel: 12, quantidade_dias_solicitados: 10 }).erro_codigo).toBe('SALDO_INSUFICIENTE'); // sobra 2
  expect(validarSolicitacaoRecesso({ ...residente, saldo_dias_disponivel: 20, quantidade_dias_solicitados: 15 }).erro_codigo).toBe('SALDO_INSUFICIENTE'); // sobra 5
  // Estagiário: a sobra não é conferida (pode ser qualquer valor, inclusive fracionado).
  expect(validarSolicitacaoRecesso({ ...base, saldo_dias_disponivel: 20 }).sucesso).toBe(true);
});
