import type { SeguimientoDelDocumento } from '../../../dominio/documento-anulado.js';
import type { DisputasEnElLibro } from '../../puertos/puertos-de-comprobantes.js';
import type { ComprobantesEnMemoria } from './dobles-de-comprobantes.soporte.js';

/** Lo que el libro recibió: las órdenes de disputa, en el orden en que llegaron. */
export type OrdenDeDisputa =
  | { orden: 'abrir'; documentoId: string; motivo: string; pruebaDePago: string }
  | { orden: 'retirar'; documentoId: string; motivo: string }
  | { orden: 'aclarar'; documentoId: string; motivo: string; documentoNuevoId: string };

/**
 * El libro de mentira: anota las órdenes y hace lo que el libro real hace al leer, que el comprobante de ese documento
 * aparezca «en disputa» mientras la disputa esté abierta. El último día del período límite siempre es el 31 de enero de 2027.
 */
export class DisputasEnMemoria implements DisputasEnElLibro {
  readonly ordenes: OrdenDeDisputa[] = [];

  constructor(private readonly comprobantes: ComprobantesEnMemoria) {}

  async abrir(_operador: unknown, disputa: { documentoId: string; motivo: string; pruebaDePago: string }) {
    this.ordenes.push({ orden: 'abrir', ...disputa });
    this.cambiar(disputa.documentoId, (seguimiento) => ({
      ...seguimiento,
      situacion: 'en_disputa',
      disputa: { motivo: disputa.motivo, prueba: disputa.pruebaDePago, hasta: '2027-01-31' },
    }));
  }

  async retirar(_operador: unknown, retiro: { documentoId: string; motivo: string }) {
    this.ordenes.push({ orden: 'retirar', ...retiro });
    this.cambiar(retiro.documentoId, (seguimiento) => ({ ...seguimiento, situacion: 'por_resolver', disputa: null }));
  }

  async aclarar(_operador: unknown, aclaracion: { documentoId: string; motivo: string; documentoNuevoId: string }) {
    this.ordenes.push({ orden: 'aclarar', ...aclaracion });
  }

  private cambiar(documentoId: string, como: (seguimiento: SeguimientoDelDocumento) => SeguimientoDelDocumento): void {
    const fila = [...this.comprobantes.filas.values()].find((c) => c.documentoDeCompraId === documentoId);
    if (fila?.seguimiento) this.comprobantes.filas.set(fila.id, { ...fila, seguimiento: como(fila.seguimiento) });
  }
}
