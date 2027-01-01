import type {
  AnulacionDeDocumento,
  DocumentoGuardado,
  NotaDeFactura,
  RepositorioDeDocumentosGuardados,
} from '../aplicacion/puertos/puertos-de-baja-de-documentos.js';
import type { DocumentoDeCompra } from '../dominio/documento-de-compra.js';

/** Documentos ya guardados, en memoria: se siembran con `sembrar` y se leen con lo que dejó cada caso de uso. */
export class DocumentosGuardadosEnMemoria implements RepositorioDeDocumentosGuardados {
  readonly filas = new Map<string, DocumentoGuardado>();
  readonly eliminados: string[] = [];
  readonly bloqueados: string[] = [];

  /** Guarda el documento como vigente y pendiente en el destino; `cambios` lo ajusta (procesado, notas…). */
  sembrar(documento: DocumentoDeCompra, cambios: Partial<DocumentoGuardado> = {}): DocumentoGuardado {
    const guardado: DocumentoGuardado = {
      respaldo: { factura: null, recibos: [], tuvoFacturas: false },
      tuvoPagos: false,
      documento,
      estado: 'vigente',
      creadoEn: new Date(),
      anuladoEn: null,
      anuladoPor: null,
      anuladoPorNombre: null,
      motivoDeAnulacion: null,
      causaDeAnulacion: null,
      procesadoEnDestinoEn: null,
      notas: [],
      motivoDeLaFactura: null,
      documentoQueModifica: null,
      ...cambios,
    };
    this.filas.set(documento.id, guardado);
    return guardado;
  }

  /** Agrega una nota (de crédito por omisión; vigente o anulada) a la factura sembrada. */
  agregarNota(
    facturaId: string,
    estado: NotaDeFactura['estado'],
    tipo: NotaDeFactura['tipo'] = 'nota_de_credito',
  ): void {
    const nota = {
      id: crypto.randomUUID(),
      tipo,
      serie: 'N',
      numero: '1',
      fechaEmision: '2026-10-02',
      total: 5000,
      estado,
    };
    this.filas.get(facturaId)?.notas.push(nota);
  }

  async buscar(id: string, bloquear: boolean): Promise<DocumentoGuardado | null> {
    if (bloquear) this.bloqueados.push(id);
    return this.filas.get(id) ?? null;
  }

  async anular(id: string, { anuladoPor, motivo, causa }: AnulacionDeDocumento): Promise<void> {
    const guardado = this.filas.get(id);
    if (!guardado) return;
    const anulado = {
      estado: 'anulado' as const,
      anuladoEn: new Date(),
      anuladoPor,
      motivoDeAnulacion: motivo,
      causaDeAnulacion: causa,
    };
    this.filas.set(id, { ...guardado, ...anulado });
  }

  async eliminar(id: string): Promise<void> {
    this.filas.delete(id);
    this.eliminados.push(id);
  }

  async marcarProcesado(id: string, procesado: boolean): Promise<void> {
    const guardado = this.filas.get(id);
    if (guardado) guardado.procesadoEnDestinoEn = procesado ? new Date() : null;
  }
}
