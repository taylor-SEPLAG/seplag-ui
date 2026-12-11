export interface RelatorioGerado {
  id: string;
  nome: string;
  formato: "pdf" | "excel";
  geradoPor: string;
  geradoEm: string;
  area: string;
  inicio: string;
  fim: string;
  quantidade: number;
  filtros: Record<string, string | boolean>;
  colunas: string[];
  arquivo: Blob;
}
function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("siconform-relatorios", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("relatorios", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function salvarRelatorio(record: RelatorioGerado): Promise<void> {
  const db = await abrirBanco();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("relatorios", "readwrite");
      tx.objectStore("relatorios").add(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function listarRelatorios(): Promise<RelatorioGerado[]> {
  const db = await abrirBanco();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("relatorios", "readonly");
      const request = tx.objectStore("relatorios").getAll();
      request.onsuccess = () =>
        resolve(
          (request.result as RelatorioGerado[]).sort((a, b) =>
            b.geradoEm.localeCompare(a.geradoEm),
          ),
        );
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}
