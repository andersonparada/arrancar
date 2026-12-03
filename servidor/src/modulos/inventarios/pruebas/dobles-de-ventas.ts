import type { DependenciasDelKardex } from '../aplicacion/kardex/dependencias-del-kardex.js';
import type { DependenciasDeVentas } from '../aplicacion/casos-uso/ventas/dependencias-de-ventas.js';
import type { ConsultasDeVentas } from '../aplicacion/puertos/consultas-de-ventas.js';
import type { SalidaDevolvible } from '../dominio/devolucion-de-venta.js';
import { NOMBRE_DE_CLASE } from '../dominio/documento.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';

/** Lo que las órdenes de venta preguntan al kardex, leído de los movimientos y documentos en memoria. */
export class ConsultasDeVentasEnMemoria implements ConsultasDeVentas {
  constructor(private readonly kardex: KardexEnMemoria) {}

  async salidasDevolvibles(movimientoIds: readonly string[]): Promise<SalidaDevolvible[]> {
    const { movimientos, documentosGuardados } = this.kardex;
    return movimientos
      .filter((m) => movimientoIds.includes(m.id) && m.vigente && m.tipo === 'salida')
      .filter((m) => documentosGuardados.get(m.documentoId)?.clase === 'salida_por_venta')
      .map((m) => ({
        movimientoId: m.id,
        articuloId: m.articuloId,
        bodegaId: m.bodegaId!,
        loteId: m.loteId,
        documentoId: m.documentoId,
        fecha: m.fecha,
        cantidad: -m.cantidad,
        devuelta: movimientos
          .filter((d) => d.vigente && d.tipo === 'entrada' && d.movimientoDeOrigenId === m.id)
          .reduce((suma, d) => suma + d.cantidad, 0n),
      }));
  }

  async devolucionesVigentesDe(documentoId: string): Promise<string[]> {
    const { movimientos, documentosGuardados } = this.kardex;
    const delDocumento = new Set(movimientos.filter((m) => m.documentoId === documentoId).map((m) => m.id));
    const documentos = movimientos
      .filter((m) => m.vigente && m.movimientoDeOrigenId && delDocumento.has(m.movimientoDeOrigenId))
      .map((m) => documentosGuardados.get(m.documentoId)!)
      .filter((d) => d.clase === 'devolucion_de_venta');
    return [...new Set(documentos.map((d) => `${NOMBRE_DE_CLASE[d.clase]} ${d.numero}`))];
  }
}

/** Las dependencias de las órdenes de venta sobre el mismo kardex en memoria del escenario. */
export function dependenciasDeVentasEnMemoria(
  dependencias: DependenciasDelKardex,
  kardex: KardexEnMemoria,
): DependenciasDeVentas {
  return { ...dependencias, ventas: new ConsultasDeVentasEnMemoria(kardex) };
}
