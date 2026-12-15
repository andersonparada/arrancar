import type { DependenciasDeObra } from '../aplicacion/casos-uso/movimientos/registrar-devolucion-de-obra.js';
import type { DependenciasDelKardex } from '../aplicacion/kardex/dependencias-del-kardex.js';
import type { ConsultasDeObra } from '../aplicacion/puertos/consultas-de-obra.js';
import type { SalidaDeObra } from '../dominio/devolucion-de-obra.js';
import { NOMBRE_DE_CLASE } from '../dominio/documento.js';
import type { KardexEnMemoria } from './dobles-del-kardex.js';

/** Lo que la devolución de obra pregunta al kardex, leído de los movimientos y documentos en memoria. */
export class ConsultasDeObraEnMemoria implements ConsultasDeObra {
  constructor(private readonly kardex: KardexEnMemoria) {}

  async salidasDeObra(movimientoIds: readonly string[]): Promise<SalidaDeObra[]> {
    const { movimientos, documentosGuardados } = this.kardex;
    return movimientos
      .filter((m) => movimientoIds.includes(m.id) && m.vigente && m.tipo === 'salida')
      .filter((m) => documentosGuardados.get(m.documentoId)?.destino === 'obra_de_activo_fijo')
      .map((m) => {
        const documento = documentosGuardados.get(m.documentoId)!;
        return {
          movimientoId: m.id,
          articuloId: m.articuloId,
          bodegaId: m.bodegaId!,
          loteId: m.loteId,
          documentoId: m.documentoId,
          activoFijoId: documento.activoFijoId!,
          usoDeLaObra: documento.usoDeLaObra!,
          fecha: m.fecha,
          cantidad: -m.cantidad,
          devuelta: movimientos
            .filter((d) => d.vigente && d.tipo === 'entrada' && d.movimientoDeOrigenId === m.id)
            .reduce((suma, d) => suma + d.cantidad, 0n),
        };
      });
  }

  async devolucionesVigentesDe(documentoId: string): Promise<string[]> {
    const { documentosGuardados } = this.kardex;
    return [...documentosGuardados.values()]
      .filter(
        (d) => d.clase === 'devolucion_de_obra' && d.estado === 'vigente' && d.documentoRelacionadoId === documentoId,
      )
      .map((d) => `${NOMBRE_DE_CLASE[d.clase]} ${d.numero}`);
  }
}

/** Las dependencias de la devolución de obra sobre el mismo kardex en memoria del escenario. */
export function dependenciasDeObraEnMemoria(
  dependencias: DependenciasDelKardex,
  kardex: KardexEnMemoria,
): DependenciasDeObra {
  return { ...dependencias, obra: new ConsultasDeObraEnMemoria(kardex) };
}
