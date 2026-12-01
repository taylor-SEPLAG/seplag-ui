import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {TIPOS_VINCULO} from './vinculos/tiposVinculo.ts';
const fonte = readFileSync(new URL('./PrototiposPage.tsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('pagina.tsx', fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function obter(nome, contexto) {
  let declaracao;
  function visitar(no) {if(ts.isVariableDeclaration(no) && no.name.getText(ast) === nome) declaracao=no;ts.forEachChild(no,visitar);}
  visitar(ast);
  assert.ok(declaracao);
  const js=ts.transpile('const '+declaracao.getText(ast)+';', {target:ts.ScriptTarget.ES2022});
  return new Function(...Object.keys(contexto), js+';return '+nome)(...Object.values(contexto));
}
const criarTipoVinculo=obter('criarTipoVinculo',{});
const tipos=obter('tiposVinculoTesteMock',{TIPOS_VINCULO,criarTipoVinculo});
const matriz=[
  [['Estatutário Civil','Estatutário Militar'],['Concurso público','Exige Carreira']],
  [['Regime Misto','Estatutário Civil'],['Comissionado']],
  [['Regime Especial'],['Processo seletivo']],
  [['Regime Especial'],['Processo seletivo']],
  [['Sem Vínculo Empregatício'],['Processo seletivo']],
  [['Sem Vínculo Empregatício'],['Processo seletivo']],
  [['Sem Vínculo Empregatício'],['Processo seletivo']],
];
matriz.forEach(([regimes,comportamentos],i)=>test(TIPOS_VINCULO[i]+' segue a matriz de parametrização',()=>{
  assert.deepEqual(tipos[i].regimesJuridicos,regimes);
  assert.deepEqual(tipos[i].comportamentos,['Gera vínculo','Permite folha',...comportamentos]);
  assert.ok(!tipos[i].comportamentos.includes('Permite acúmulo de vínculo'));
}));
