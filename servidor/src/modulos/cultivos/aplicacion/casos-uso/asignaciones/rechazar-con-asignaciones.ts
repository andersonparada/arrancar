import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CambioDeMovimiento } from '../../../../core/contratos/bancos.contratos.js';
import {
  DocumentoConAsignaciones,
  LineaAsignadaAntesDeLaFactura,
  LineaConAsignaciones,
  MovimientoConAsignaciones,
} from '../../../dominio/errores-de-asignaciones.js';
import type { DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

type Piezas = Pick<DependenciasDeAsignaciones, 'unidadDeTrabajo' | 'contador'>;

/**
 * Atiende los avisos del Libro de compras (`documento_por_anular` y `documento_por_eliminar`) y de Bancos
 * (`movimiento_por_cambiar`). Corre dentro de la transacción de quien avisa, con un operador que puede no ver la
 * localidad del ciclo: por eso cuenta por funciones `security definer` y el mensaje no nombra ciclo ni localidad (S-1).
 */
export class RechazarConAsignaciones {
  constructor(private readonly piezas: Piezas) {}

  /** @throws DocumentoConAsignaciones si alguna línea del documento tiene asignaciones vigentes. */
  documento(operador: Operador, { documentoId }: { documentoId: string }): Promise<void> {
    return this.piezas.unidadDeTrabajo.ejecutar(operador, async () => {
      if ((await this.piezas.contador.deDocumento(documentoId)) > 0) throw new DocumentoConAsignaciones();
    });
  }

  /** @throws LineaConAsignaciones si la línea tiene asignaciones vigentes y se la quiere llevar al inventario. */
  linea(operador: Operador, { lineaId }: { lineaId: string }): Promise<void> {
    return this.piezas.unidadDeTrabajo.ejecutar(operador, async () => {
      if ((await this.piezas.contador.deLinea(lineaId)) > 0) throw new LineaConAsignaciones();
    });
  }

  /** @throws LineaAsignadaAntesDeLaFactura si la línea del recibo tiene asignaciones vigentes. */
  lineaRespaldada(operador: Operador, { lineaId }: { lineaId: string }): Promise<void> {
    return this.piezas.unidadDeTrabajo.ejecutar(operador, async () => {
      if ((await this.piezas.contador.deLinea(lineaId)) > 0) throw new LineaAsignadaAntesDeLaFactura();
    });
  }

  /**
   * Cualquier cambio del movimiento (anular, eliminar, corregir, reclasificar…) con asignaciones vigentes se rechaza;
   * solo `desmarcar` (algo de Cuentas por pagar) no toca lo que Cultivos asignó.
   * @throws MovimientoConAsignaciones si el movimiento tiene asignaciones vigentes.
   */
  movimiento(operador: Operador, aviso: { movimientoId: string; cambio: CambioDeMovimiento }): Promise<void> {
    if (aviso.cambio === 'desmarcar') return Promise.resolve();
    return this.piezas.unidadDeTrabajo.ejecutar(operador, async () => {
      if ((await this.piezas.contador.deMovimiento(aviso.movimientoId)) > 0) throw new MovimientoConAsignaciones();
    });
  }
}
