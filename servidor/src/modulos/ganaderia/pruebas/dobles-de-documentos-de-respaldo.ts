import type { DocumentoDeRespaldoDto } from '../aplicacion/dto/documento-de-respaldo.dto.js';
import type { DocumentosDeRespaldo } from '../aplicacion/puertos/consultas-de-salidas.js';
import type { DuenoDeDocumento } from '../dominio/documento-de-respaldo.js';

interface Registro {
  documento: DocumentoDeRespaldoDto;
  dueno: DuenoDeDocumento;
}

/** Documentos de respaldo en memoria; los dueños que existen se declaran con `habilitarDueno`. */
export class DocumentosDeRespaldoEnMemoria implements DocumentosDeRespaldo {
  private readonly registros = new Map<string, Registro>();
  private readonly duenos = new Set<string>();

  habilitarDueno({ tipo, id }: DuenoDeDocumento): void {
    this.duenos.add(`${tipo}:${id}`);
  }

  async existeElDueno({ tipo, id }: DuenoDeDocumento): Promise<boolean> {
    return this.duenos.has(`${tipo}:${id}`);
  }

  async delDueno({ tipo, id }: DuenoDeDocumento): Promise<DocumentoDeRespaldoDto[]> {
    return [...this.registros.values()]
      .filter((r) => r.dueno.tipo === tipo && r.dueno.id === id)
      .map((r) => r.documento);
  }

  async buscar(documentoId: string) {
    return this.registros.get(documentoId) ?? null;
  }

  async agregar(
    dueno: DuenoDeDocumento,
    datos: Omit<DocumentoDeRespaldoDto, 'id' | 'archivoId'>,
  ): Promise<DocumentoDeRespaldoDto> {
    const documento = { ...datos, id: crypto.randomUUID(), archivoId: null };
    this.registros.set(documento.id, { documento, dueno });
    return documento;
  }

  async ponerArchivo(documentoId: string, archivoId: string): Promise<void> {
    const registro = this.registros.get(documentoId);
    if (registro) registro.documento = { ...registro.documento, archivoId };
  }

  async quitar(documentoId: string): Promise<void> {
    this.registros.delete(documentoId);
  }
}
