import {it,expect} from 'vitest';
import {v2Seed,v2Create,v2CreateCommissionedPair} from './v2Store';
it('mantém tabelas comissionadas e rejeita exceções',()=>{
 const base={...structuredClone(v2Seed()[0]),kind:'padrao' as const,cargoId:101,jornada:'40 horas',inicio:'2026-01-01',fim:undefined,editais:[],links:[{tipo:'Exclusivamente Comissionado',inicio:'2026-01-01',incideRga:false}]};
 const principals=v2CreateCommissionedPair([],base,'7000','85');expect(principals.ok).toBe(true);if(!principals.ok)return;
 const input={...base,kind:'excecao' as const,parentId:principals.created[0].id,perfil:'Auditoria'};
 const direct=v2Create(principals.records,input);expect(direct.ok).toBe(false);if(!direct.ok)expect(direct.message).toContain('não possuem tabelas de exceção');
 expect(v2CreateCommissionedPair(principals.records,input,'8000','90').ok).toBe(false);
});
