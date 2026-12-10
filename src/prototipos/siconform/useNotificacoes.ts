import { useEffect, useMemo, useState } from "react";
import { type Area, type Chamado, USUARIO_SICONFORM_LOGADO } from "./model";
import {
  gerarNotificacoes,
  reunirNotificacoes,
  TIPOS_NOTIFICACAO,
  type Notificacao,
} from "./notificationModel";

interface Caixa {
  itens: Notificacao[];
  lidas: string[];
}
export function useNotificacoes(
  chamados: Chamado[],
  area: Area,
  usuario = USUARIO_SICONFORM_LOGADO,
) {
  const chave = `sigep.siconform.notificacoes.v1:${encodeURIComponent(usuario.nome.trim().toLocaleLowerCase("pt-BR"))}:${usuario.orgao ?? ""}`;
  const ler = (): Caixa => {
    try {
      const dados = JSON.parse(localStorage.getItem(chave) ?? "null");
      if (
        Array.isArray(dados?.itens) &&
        Array.isArray(dados?.lidas) &&
        dados.lidas.every((id: unknown) => typeof id === "string") &&
        dados.itens.every(
          (item: Notificacao) =>
            item &&
            typeof item.id === "string" &&
            typeof item.chamadoId === "string" &&
            typeof item.protocolo === "string" &&
            typeof item.descricao === "string" &&
            typeof item.solicitante === "boolean" &&
            Object.hasOwn(TIPOS_NOTIFICACAO, item.tipo) &&
            Number.isFinite(Date.parse(item.data)),
        )
      )
        return dados;
    } catch {
      /* Sem armazenamento, a caixa continua disponível nesta sessão. */
    }
    return { itens: [], lidas: [] };
  };
  const inicialDaConta = useMemo(ler, [chave]);
  const [estado, setEstado] = useState(() => ({
    chave,
    caixa: inicialDaConta,
  }));
  const caixa = estado.chave === chave ? estado.caixa : inicialDaConta;
  const [erro, setErro] = useState("");
  const itens = useMemo(
    () => reunirNotificacoes(caixa.itens, gerarNotificacoes(chamados, usuario)),
    [caixa.itens, chamados, usuario],
  );
  useEffect(() => {
    try {
      localStorage.setItem(
        chave,
        JSON.stringify({ itens, lidas: caixa.lidas }),
      );
      setErro("");
    } catch {
      setErro(
        "Não foi possível guardar a leitura das notificações neste navegador.",
      );
    }
  }, [chave, itens, caixa.lidas]);
  useEffect(() => {
    const atualizar = (evento: StorageEvent) => {
      if (evento.key === chave) setEstado({ chave, caixa: ler() });
    };
    window.addEventListener("storage", atualizar);
    return () => window.removeEventListener("storage", atualizar);
  }, [chave]);
  const lerPreferencias = (): boolean[] => {
    try {
      const values = JSON.parse(
        localStorage.getItem("siconform.notification-preferences") ?? "null",
      );
      return Array.isArray(values) &&
        values.length === 5 &&
        values.every((value) => typeof value === "boolean")
        ? values
        : [true, true, true, true, true];
    } catch {
      return [true, true, true, true, true];
    }
  };
  const [preferencias, setPreferencias] = useState(lerPreferencias);
  useEffect(() => {
    const atualizar = () => setPreferencias(lerPreferencias());
    window.addEventListener("siconform-preferences", atualizar);
    window.addEventListener("storage", atualizar);
    return () => {
      window.removeEventListener("siconform-preferences", atualizar);
      window.removeEventListener("storage", atualizar);
    };
  }, []);
  const visiveis = itens
    .filter((item) => {
      if (area !== "Setorial") return item.solicitante || item.destino === area;
      const chamado = chamados.find(
        (registro) => registro.id === item.chamadoId,
      );
      if (!chamado) return false;
      const normalizar = (valor: string) =>
        valor.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
      const criadaPelaSetorial =
        chamado.historico[0]?.area === "Setorial" &&
        (normalizar(chamado.solicitante) === normalizar(usuario.nome) ||
          Boolean(
            usuario.orgao &&
            normalizar(chamado.orgao) === normalizar(usuario.orgao),
          ));
      const aguardandoSetorial =
        chamado.situacao === "Aguardando Setorial" &&
        chamado.responsavel === "Setorial";
      return (
        criadaPelaSetorial ||
        (aguardandoSetorial && item.destino === "Setorial")
      );
    })
    .filter((item) => {
      if (item.tipo === "devolucao" && item.destino === "Setorial")
        return preferencias[2];
      if (
        item.destino === area &&
        ["recebimento", "encaminhamento"].includes(item.tipo)
      )
        return preferencias[3];
      if (item.solicitante) return preferencias[0];
      if (item.destino === area) return preferencias[1];
      return preferencias[0];
    });
  // Gravar antes de navegar: a troca de rota desmonta esta caixa.
  const atualizar = (lidas: string[]) => {
    const proxima = { itens, lidas };
    try {
      localStorage.setItem(chave, JSON.stringify(proxima));
      setErro("");
    } catch {
      setErro(
        "Não foi possível guardar a leitura das notificações neste navegador.",
      );
    }
    setEstado({ chave, caixa: proxima });
  };
  const marcar = (id: string, lida: boolean) =>
    atualizar(
      lida
        ? [...new Set([...caixa.lidas, id])]
        : caixa.lidas.filter((valor) => valor !== id),
    );
  const marcarTodas = () =>
    atualizar([
      ...new Set([...caixa.lidas, ...visiveis.map((item) => item.id)]),
    ]);
  return {
    itens: visiveis,
    lidas: caixa.lidas,
    naoLidas: visiveis.filter((item) => !caixa.lidas.includes(item.id)).length,
    marcar,
    marcarTodas,
    erro,
  };
}
