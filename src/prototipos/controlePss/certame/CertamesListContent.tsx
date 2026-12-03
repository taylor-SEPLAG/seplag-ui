import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CONTROLE_PSS_BASE_PATH as BASE } from "../constants";
import { useControlePssStore } from "../controlePssStore";
import { SpecArea, SpecificationMode } from "../../shared/visualizationModes";
import { certamesListBlockSpecifications, certamesListBusinessItems, certamesListFilterSpecifications, certamesListScreenSpecification } from "./CertamesListSpecifications";
import { ORGAOS_CERTAME, SITUACOES_CERTAME, TIPOS_CERTAME } from "./dominios";
import type { Certame, SituacaoCertame, TipoCertame } from "./types";
import { lerRascunhosCertame, limparRascunhoCertame, type RascunhoCertame } from "./rascunhoCertameStore";
import type { CertameBasicoIngresso } from "./certameBasicoIngresso";
import { HistoricoSituacoesCertameModal } from "./HistoricoSituacoesCertameModal";
import { RegistrarSituacaoCertameModal } from "./RegistrarSituacaoCertameModal";
import { podeEditarCertame } from "./validations";
import { localizarCertameIngresso } from '../../ingresso/certameIngresso';
import { stringToDateSeplag } from "@uteis/manipulaData";
import { CardSeplag } from "@componentes/Card";
import { BadgeSeplag } from "@componentes/Badge";
import { BotaoAdicionarSeplag, BotaoLimparFiltroSeplag, BotaoVoltarSeplag } from "@componentes/Botao";
import { ModalSeplag } from "@componentes/Modal";
import { MensagemSeplag } from "@componentes/Mensagem";
import "./certame.css";

const abaLabel:Record<RascunhoCertame["aba"], string> = { IDENTIFICACAO:"Identificação", CRONOGRAMA:"Cronograma", FINANCEIRO:"Contrato e Custos", VAGAS_COTAS:"Vagas", DOCUMENTOS:"Documentos" };

const situacaoLabel:Record<SituacaoCertame,string> = Object.fromEntries(SITUACOES_CERTAME.map((item) => [item.value, item.label])) as Record<SituacaoCertame,string>;
const situacaoEstilo:Record<SituacaoCertame,{ color:string; bg:string }> = {
 ABERTO: { color:"#0b6199", bg:"#e9f3fc" },
 RETIFICACAO_EDITAL: { color:"#55637a", bg:"#eef1f5" },
 HOMOLOGADO: { color:"#147441", bg:"#e2f5e8" },
 RETIFICACAO_HOMOLOGACAO: { color:"#55637a", bg:"#eef1f5" },
 PRORROGACAO_VALIDADE: { color:"#8a5c00", bg:"#fff1cf" },
 CANCELADO_ANULADO: { color:"#ad3039", bg:"#ffe3e5" },
 PARALISADO: { color:"#ad3039", bg:"#ffe3e5" },
 HOMOLOGACAO_PARCIAL: { color:"#8a5c00", bg:"#fff1cf" },
 RETIFICACAO_HOMOLOGACAO_PARCIAL: { color:"#8a5c00", bg:"#fff1cf" },
};
const tipoLabel:Record<TipoCertame,string> = Object.fromEntries(TIPOS_CERTAME.map((item) => [item.value, item.label])) as Record<TipoCertame,string>;

const ITENS_POR_PAGINA_OPCOES = [10, 20, 30];

export function CertamesListContent() {
 const { certames, certamesBasicosIngresso } = useControlePssStore();
 const basicos=certamesBasicosIngresso.filter(b => !localizarCertameIngresso({id:b.gestaoIngressoId,edital:b.numeroEditalOrgao,tipo:b.tipoCertame === 'CONCURSO_PUBLICO' ? 'Concurso' : 'Processo Seletivo',orgao:b.setor},certames));
 const cadastros=[...certames,...basicos];
 const navigate = useNavigate();
 const location = useLocation();
 // CA01 (Novo Certame): quem tenta acessar /certames/novo direto pela URL é redirecionado para cá
 // com este aviso (ver CertameFormContent) — exibido uma vez, some ao ser fechado ou ao navegar de novo.
 const [avisoTipoCertame, setAvisoTipoCertame] = useState<string | null>((location.state as { avisoTipoCertame?:string } | null)?.avisoTipoCertame ?? null);
 useEffect(() => {
  if (!avisoTipoCertame) return undefined;
  const temporizador = setTimeout(() => setAvisoTipoCertame(null), 6000);
  return () => clearTimeout(temporizador);
 }, [avisoTipoCertame]);
 const [orgaoFiltro, setOrgaoFiltro] = useState("");
 const [exercicioFiltro, setExercicioFiltro] = useState("");
 const [nomeEditalFiltro, setNomeEditalFiltro] = useState("");
 const [tipoFiltro, setTipoFiltro] = useState<TipoCertame | "">("");
 const [situacaoFiltro, setSituacaoFiltro] = useState<SituacaoCertame | "">("");
 const [pagina, setPagina] = useState(1);
 const [itensPorPagina, setItensPorPagina] = useState(10);
 const [certameHistoricoId, setCertameHistoricoId] = useState<string | null>(null);
 const [certameRegistrarSituacaoId, setCertameRegistrarSituacaoId] = useState<string | null>(null);
 const [acoesMenuAbertoId, setAcoesMenuAbertoId] = useState<string | null>(null);
 const [basicoDetalheId, setBasicoDetalheId] = useState<string | null>(null);
 // "Adicionar" abre um modal para escolher o tipo (Concurso Público/PSS) antes de ir pro formulário
 // — a tela de seleção deixa de aparecer inline dentro do form nesse fluxo (continua existindo lá
 // como retaguarda para quem chega direto em /certames/novo sem passar por este modal).
 const [modalTipoAberto, setModalTipoAberto] = useState(false);

 // Certames em cadastro (fase "Abertura/Cadastro"), ainda não salvos como registro — o progresso
 // fica em rascunho local (ver rascunhoCertameStore) até a conclusão do cadastro; sinalizado aqui
 // como pendência para retomada, já que eles não aparecem na lista de certames efetivamente salvos.
 // Vários certames podem chegar simultaneamente (RN008), então mais de um rascunho pode existir ao
 // mesmo tempo — cada um com seu próprio aviso e ações.
 const [rascunhos, setRascunhos] = useState<RascunhoCertame[]>(() => lerRascunhosCertame());
 const descartarRascunho = (id:string) => {
  if (!window.confirm("Descartar o rascunho deste cadastro? O progresso não salvo será perdido.")) return;
  limparRascunhoCertame(id);
  setRascunhos((atuais) => atuais.filter((item) => item.id !== id));
 };

 const exercicios = useMemo(() => Array.from(new Set(cadastros.map((item) => item.anoConcurso))).sort((a, b) => b - a).map((ano) => String(ano)), [certames,certamesBasicosIngresso]);
 const nomesEdital = useMemo(() => Array.from(new Set(cadastros.map((item) => item.nomeEdital))).sort((a, b) => a.localeCompare(b, "pt-BR")), [certames,certamesBasicosIngresso]);

 // Cards de indicadores acima do filtro — mesmo padrão de "Efetivo Exercício"/"Controle de Vagas"
 // (faixa de KPIs resumindo a lista antes de filtrar).
 const indicadores = useMemo(() => [
  { label:"Total de certames", value:cadastros.length, icon:"pi pi-briefcase", tone:"blue" },
  { label:"Em abertura", value:cadastros.filter((item) => item.situacaoAtual === "ABERTO").length, icon:"pi pi-hourglass", tone:"amber" },
  { label:"Homologados", value:cadastros.filter((item) => item.situacaoAtual === "HOMOLOGADO").length, icon:"pi pi-check-circle", tone:"green" },
  { label:"Cancelados/Paralisados", value:cadastros.filter((item) => item.situacaoAtual === "CANCELADO_ANULADO" || item.situacaoAtual === "PARALISADO").length, icon:"pi pi-ban", tone:"red" },
 ], [certames,certamesBasicosIngresso]);

 const lista = useMemo(() => {
  return certames.filter((certame) =>
   (!orgaoFiltro || certame.setor === orgaoFiltro) &&
   (!exercicioFiltro || String(certame.anoConcurso) === exercicioFiltro) &&
   (!nomeEditalFiltro || certame.nomeEdital === nomeEditalFiltro) &&
   (!tipoFiltro || certame.tipoCertame === tipoFiltro) &&
   (!situacaoFiltro || certame.situacaoAtual === situacaoFiltro),
  // RN011: ordenada por data de publicação do edital, mais recente primeiro.
  ).sort((a, b) => (stringToDateSeplag(b.dataPublicacaoEdital)?.getTime() ?? 0) - (stringToDateSeplag(a.dataPublicacaoEdital)?.getTime() ?? 0));
 }, [certames, orgaoFiltro, exercicioFiltro, nomeEditalFiltro, tipoFiltro, situacaoFiltro]);
 const listaBasicos=basicos.filter(b => (!orgaoFiltro || b.setor===orgaoFiltro) && (!exercicioFiltro || String(b.anoConcurso)===exercicioFiltro)
   && (!nomeEditalFiltro || b.nomeEdital===nomeEditalFiltro) && (!tipoFiltro || b.tipoCertame===tipoFiltro) && (!situacaoFiltro || b.situacaoAtual===situacaoFiltro));

 // Cadastros básicos (pendentes de complementação) vêm primeiro e entram na mesma paginação dos
 // certames oficiais — antes ficavam fora dela e se repetiam em todas as páginas.
 type LinhaCertame = { tipo:"basico"; item:CertameBasicoIngresso } | { tipo:"oficial"; item:Certame };
 const linhas:LinhaCertame[] = [
  ...listaBasicos.map((item) => ({ tipo:"basico" as const, item })),
  ...lista.map((item) => ({ tipo:"oficial" as const, item })),
 ];
 const totalPaginas = Math.max(1, Math.ceil(linhas.length / itensPorPagina));
 const paginaAtual = Math.min(pagina, totalPaginas);
 const linhasPaginadas = linhas.slice((paginaAtual - 1) * itensPorPagina, paginaAtual * itensPorPagina);
 const basicoDetalhe = basicos.find((item) => item.id === basicoDetalheId) ?? null;

 const limparFiltros = () => {
  setOrgaoFiltro(""); setExercicioFiltro(""); setNomeEditalFiltro(""); setTipoFiltro(""); setSituacaoFiltro("");
  setPagina(1);
 };

 return <SpecificationMode screen={certamesListScreenSpecification} businessItems={certamesListBusinessItems}>
  <div className="prototype-page-content prototype-page-content--white prototype-ingressos-teste-list-page">
   <CardSeplag title="Cadastro de Certames" cols="12" cardHeaderClassNames="prototype-regime-card prototype-ingressos-card">
    <div className="col-12"><div className="prototype-ingressos-teste-content">
     <SpecArea metadata={certamesListBlockSpecifications.aviso}><p className="prototype-ingressos-teste-support">Concursos Públicos e Processos Seletivos Simplificados cadastrados no SIGEP com base no edital publicado, para fins de vínculo do candidato e prestação de contas ao TCE-MT.</p></SpecArea>
     {avisoTipoCertame && <MensagemSeplag severity="warning" message={avisoTipoCertame} cols="12" />}
     <hr className="prototype-ingressos-teste-header-divider" />

     <section className="prototype-ingressos-teste-indicators prototype-certames-list-indicators" aria-label="Indicadores de certames">
      {indicadores.map((indicador) => <article key={indicador.label} className={`prototype-ingressos-teste-indicator prototype-ingressos-teste-indicator--${indicador.tone}`}>
       <span className="prototype-ingressos-teste-indicator-icon" aria-hidden="true"><i className={indicador.icon} /></span>
       <div><span>{indicador.label}</span><strong>{indicador.value.toLocaleString("pt-BR")}</strong></div>
      </article>)}
     </section>

     <div className="prototype-category-filters prototype-ingressos-filters prototype-certame-list-filters grid">
      <SpecArea metadata={certamesListFilterSpecifications["Ano"]}><label className="prototype-native-field">
       <span>Ano</span>
       <select value={exercicioFiltro} onChange={(event) => { setExercicioFiltro(event.target.value); setPagina(1); }}>
        <option value="">Todos</option>
        {exercicios.map((ano) => <option key={ano} value={ano}>{ano}</option>)}
       </select>
      </label></SpecArea>
      <SpecArea metadata={certamesListFilterSpecifications["Nome do edital"]}><label className="prototype-native-field">
       <span>Nome do edital</span>
       <select value={nomeEditalFiltro} onChange={(event) => { setNomeEditalFiltro(event.target.value); setPagina(1); }}>
        <option value="">Todos</option>
        {nomesEdital.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
       </select>
      </label></SpecArea>
      <SpecArea metadata={certamesListFilterSpecifications["Órgão mandante"]}><label className="prototype-native-field">
       <span>Órgão mandante</span>
       <select value={orgaoFiltro} onChange={(event) => { setOrgaoFiltro(event.target.value); setPagina(1); }}>
        <option value="">Todos</option>
        {ORGAOS_CERTAME.map((item) => <option key={item} value={item}>{item}</option>)}
       </select>
      </label></SpecArea>
      <SpecArea metadata={certamesListFilterSpecifications["Tipo do certame"]}><label className="prototype-native-field">
       <span>Tipo do certame</span>
       <select value={tipoFiltro} onChange={(event) => { setTipoFiltro(event.target.value as TipoCertame | ""); setPagina(1); }}>
        <option value="">Todos</option>
        {TIPOS_CERTAME.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
       </select>
      </label></SpecArea>
      <SpecArea metadata={certamesListFilterSpecifications["Situação"]}><label className="prototype-native-field">
       <span>Situação</span>
       <select value={situacaoFiltro} onChange={(event) => { setSituacaoFiltro(event.target.value as SituacaoCertame | ""); setPagina(1); }}>
        <option value="">Todas</option>
        {SITUACOES_CERTAME.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
       </select>
      </label></SpecArea>
      <div className="prototype-category-clear">
       <BotaoLimparFiltroSeplag type="button" label="Limpar filtros" icon="pi pi-refresh" onClick={limparFiltros} />
      </div>
     </div>

     <div className="prototype-certame-list-acoes">
      <BotaoAdicionarSeplag label="Adicionar" onClick={() => setModalTipoAberto(true)} />
     </div>

     <SpecArea metadata={certamesListBlockSpecifications.lista}><div className="prototype-efetivo-exercicio-table-wrap">
      <table className="prototype-simple-table">
       <thead>
        <tr>
         <th>Nº do certame</th>
         <th>Ano</th>
         <th>Nome do edital</th>
         <th>Órgão mandante</th>
         <th>Tipo do certame</th>
         <th>Situação</th>
         <th>Ações</th>
        </tr>
       </thead>
       <tbody>
        {rascunhos.map((rascunho) => <tr key={rascunho.id} className="prototype-certames-rascunho-linha">
         <td>{rascunho.valores.numeroConcurso || "-"}</td>
         <td>{rascunho.valores.anoConcurso || "-"}</td>
         <td>{rascunho.valores.nomeEdital || "Novo certame"}</td>
         <td>{rascunho.valores.setor || "-"}</td>
         <td>{tipoLabel[rascunho.valores.tipoCertame] ?? "_"}</td>
         <td><BadgeSeplag label="Em andamento" color="#8a5c00" bg="#fff1cf" border="transparent" size="sm" /></td>
         <td>
          <div className="prototype-ingresso-candidato-actions">
           <div className="prototype-ingresso-actions-dropdown">
            <div className="prototype-ingresso-actions-trigger" role="group" aria-label="Ações do rascunho">
             <button type="button" className="prototype-ingresso-actions-eye" title={`Continuar cadastro — parou na etapa "${abaLabel[rascunho.aba]}"`} aria-label="Editar rascunho" onClick={() => navigate(`${BASE}/certames/novo?rascunho=${rascunho.id}`)}>
              <i className="pi pi-pencil" aria-hidden="true" />
             </button>
             <button type="button" className="prototype-ingresso-actions-arrow" title="Excluir rascunho" aria-label="Excluir rascunho" onClick={() => descartarRascunho(rascunho.id)}>
              <i className="pi pi-trash" aria-hidden="true" />
             </button>
            </div>
           </div>
          </div>
         </td>
        </tr>)}
        {rascunhos.length === 0 && linhasPaginadas.length === 0
         ? <tr><td colSpan={7} className="prototype-empty-table-cell">Nenhum certame encontrado para os filtros informados.</td></tr>
         : linhasPaginadas.map((linha) => {
          if (linha.tipo === "basico") {
           const b = linha.item;
           const estilo = situacaoEstilo[b.situacaoAtual] ?? situacaoEstilo.HOMOLOGADO;
           return (
            <tr key={b.id}>
             {/* O número do certame só existe depois da complementação do cadastro. */}
             <td>—</td>
             <td>{b.anoConcurso}</td>
             <td>{b.nomeEdital}<small style={{ display:"block" }}>Origem: Gestão de Ingresso · {b.numeroEditalOrgao}</small></td>
             <td>{b.setor}</td>
             <td>{tipoLabel[b.tipoCertame]}</td>
             <td><BadgeSeplag label={situacaoLabel[b.situacaoAtual]} color={estilo.color} bg={estilo.bg} border="transparent" size="sm" /><small style={{ display:"block" }}>Cadastro básico pendente de complementação</small></td>
             <td>
              <div className="prototype-ingresso-candidato-actions">
               <div className="prototype-ingresso-actions-dropdown">
                <div className="prototype-ingresso-actions-trigger" role="group" aria-label="Ações do cadastro básico">
                 <button type="button" className="prototype-ingresso-actions-eye" title="Visualizar" aria-label="Visualizar cadastro básico" onClick={() => setBasicoDetalheId(b.id)}>
                  <i className="pi pi-eye" aria-hidden="true" />
                 </button>
                </div>
               </div>
              </div>
             </td>
            </tr>
           );
          }
          const row = linha.item;
          const menuId = row.id;
          return (
           <tr key={row.id}>
            <td>{row.numeroConcurso}</td>
            <td>{row.anoConcurso}</td>
            <td>{row.nomeEdital}</td>
            <td>{row.setor}</td>
            <td>{tipoLabel[row.tipoCertame]}</td>
            <td><BadgeSeplag label={situacaoLabel[row.situacaoAtual]} color={situacaoEstilo[row.situacaoAtual].color} bg={situacaoEstilo[row.situacaoAtual].bg} border="transparent" size="sm" /></td>
            <td>
             <div className="prototype-ingresso-candidato-actions">
              <div className="prototype-ingresso-actions-dropdown">
               <div className="prototype-ingresso-actions-trigger" role="group" aria-label="Ações do certame">
                <button type="button" className="prototype-ingresso-actions-eye" title="Visualizar" aria-label="Visualizar" onClick={() => navigate(`${BASE}/certames/${row.id}?modo=visualizar`)}>
                 <i className="pi pi-eye" aria-hidden="true" />
                </button>
                <button type="button" className="prototype-ingresso-actions-arrow" title="Mais ações" aria-label="Mais ações" aria-expanded={acoesMenuAbertoId === menuId} onClick={() => setAcoesMenuAbertoId((atual) => atual === menuId ? null : menuId)}>
                 <i className="pi pi-chevron-down" aria-hidden="true" />
                </button>
               </div>
               {acoesMenuAbertoId === menuId && <div className="prototype-ingresso-actions-menu" role="menu">
                {/* RN001: Editar só aparece com o certame em Abertura ou Retificação de Edital. */}
                {podeEditarCertame(row.situacaoAtual) && <button type="button" role="menuitem" onClick={() => { setAcoesMenuAbertoId(null); navigate(`${BASE}/certames/${row.id}`); }}>
                 <i className="pi pi-pencil" aria-hidden="true" /><span>Editar</span>
                </button>}
                <button type="button" role="menuitem" onClick={() => { setAcoesMenuAbertoId(null); setCertameHistoricoId(row.id); }}>
                 <i className="pi pi-history" aria-hidden="true" /><span>Histórico</span>
                </button>
                <button type="button" role="menuitem" onClick={() => { setAcoesMenuAbertoId(null); setCertameRegistrarSituacaoId(row.id); }}>
                 <i className="pi pi-plus-circle" aria-hidden="true" /><span>Nova Situação</span>
                </button>
               </div>}
              </div>
             </div>
            </td>
           </tr>
          );
         })}
       </tbody>
      </table>
     </div></SpecArea>

     <nav className="prototype-efetivo-exercicio-pagination" aria-label="Paginação de certames">
      <button type="button" aria-label="Primeira página" disabled={paginaAtual === 1} onClick={() => setPagina(1)}><i className="pi pi-angle-double-left" aria-hidden="true" /></button>
      <button type="button" aria-label="Página anterior" disabled={paginaAtual === 1} onClick={() => setPagina((atual) => Math.max(1, atual - 1))}><i className="pi pi-angle-left" aria-hidden="true" /></button>
      <span aria-current="page">{paginaAtual}</span>
      <button type="button" aria-label="Próxima página" disabled={paginaAtual === totalPaginas} onClick={() => setPagina((atual) => Math.min(totalPaginas, atual + 1))}><i className="pi pi-angle-right" aria-hidden="true" /></button>
      <button type="button" aria-label="Última página" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(totalPaginas)}><i className="pi pi-angle-double-right" aria-hidden="true" /></button>
      <select aria-label="Itens por página" value={itensPorPagina} onChange={(event) => { setItensPorPagina(Number(event.target.value)); setPagina(1); }}>
       {ITENS_POR_PAGINA_OPCOES.map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
      </select>
     </nav>
    </div></div>
   </CardSeplag>
  </div>
  {certameHistoricoId && <HistoricoSituacoesCertameModal certameId={certameHistoricoId} onClose={() => setCertameHistoricoId(null)} />}
  {certameRegistrarSituacaoId && <RegistrarSituacaoCertameModal certameId={certameRegistrarSituacaoId} onClose={() => setCertameRegistrarSituacaoId(null)} />}
  <ModalSeplag
   visible={basicoDetalhe !== null}
   titulo="Cadastro básico — pendente de complementação"
   fechar={() => setBasicoDetalheId(null)}
   tamanho="640px"
   closeOnEscape
   customFooter={<BotaoVoltarSeplag type="button" onClick={() => setBasicoDetalheId(null)} />}
  >
   {basicoDetalhe && <div className="col-12">
    <dl className="prototype-certame-basico-detalhe">
     <dt>Identificador</dt><dd>{basicoDetalhe.id}</dd>
     <dt>Edital de origem</dt><dd>{basicoDetalhe.numeroEditalOrgao} (Gestão de Ingresso nº {basicoDetalhe.gestaoIngressoId})</dd>
     <dt>Vagas imediatas</dt><dd>{basicoDetalhe.vagasTotaisEdital ?? "Não informado"}</dd>
     <dt>Cadastro de reserva</dt><dd>{basicoDetalhe.cadastroReservaEdital ?? 0}</dd>
     <dt>Criado em</dt><dd>{new Date(basicoDetalhe.criadoEm).toLocaleString("pt-BR", { timeZone:"America/Cuiaba" })}</dd>
     <dt>Cargos/Funções conhecidos</dt><dd>{basicoDetalhe.cargosConhecidos.map((c) => [c.cargo, c.orgao, c.polo, c.tipoVaga].filter(Boolean).join(" · ")).join("; ") || "Não informados"}</dd>
     <dt>Pendências</dt><dd>{basicoDetalhe.camposPendentes.join("; ") || "Nenhuma"}</dd>
    </dl>
   </div>}
  </ModalSeplag>
  <ModalSeplag
   visible={modalTipoAberto}
   titulo="Novo Certame"
   fechar={() => setModalTipoAberto(false)}
   tamanho="640px"
   closeOnEscape
   customFooter={<BotaoVoltarSeplag type="button" onClick={() => setModalTipoAberto(false)} />}
  >
   <div className="col-12 prototype-certame-tipo-gate">
    <p>Selecione o tipo de certame que deseja cadastrar.</p>
    <div className="prototype-certame-tipo-gate-options">
     {TIPOS_CERTAME.map((item) => <button key={item.value} type="button" className="prototype-certame-tipo-card" onClick={() => navigate(`${BASE}/certames/novo?tipo=${item.value}`)}>
      <strong>{item.label}</strong>
      <span>Sigla: {item.value === "CONCURSO_PUBLICO" ? "Conc" : "PSS"}</span>
     </button>)}
    </div>
   </div>
  </ModalSeplag>
 </SpecificationMode>;
}
