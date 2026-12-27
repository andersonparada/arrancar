import type { NuevoResto, RepositorioDeRestos, Resto } from '../aplicacion/puertos/repositorio-de-restos.js';
import type { RestoDelDocumento } from '../dominio/errores-de-restos.js';

/** Los restos descartados en memoria. */
export class RestosEnMemoria implements RepositorioDeRestos {
  readonly guardados: Resto[] = [];

  /** Lo descartado hoy de la línea, como línea de factura o como la nota que compensa. */
  de(lineaId: string): bigint {
    return this.guardados
      .filter((r) => r.vigente && (r.lineaId === lineaId || r.lineaDeNotaId === lineaId))
      .reduce((suma, r) => suma + r.montoCentavos, 0n);
  }

  async agregar(resto: NuevoResto): Promise<string> {
    const id = `resto-${this.guardados.length + 1}`;
    this.guardados.push({ ...resto, id, vigente: true });
    return id;
  }

  async buscar(restoId: string): Promise<Resto | null> {
    const resto = this.guardados.find((r) => r.id === restoId);
    return resto ? { ...resto } : null;
  }

  async devolver(restoId: string): Promise<void> {
    this.guardados.find((r) => r.id === restoId)!.vigente = false;
  }

  async vigentesDelDocumento(documentoId: string): Promise<RestoDelDocumento[]> {
    return this.guardados
      .filter((r) => r.vigente && (r.documentoId === documentoId || r.documentoDeNotaId === documentoId))
      .map((r) => ({ documento: r.documentoId, numeroDeLinea: 1, montoCentavos: r.montoCentavos }));
  }
}
