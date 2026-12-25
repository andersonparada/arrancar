import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { RetencionesPorEntregarDto } from '../../dto/retencion.dto.js';
import { aRetencionDto, cifraSegun } from './a-dto-de-retencion.js';
import {
  estadoDeLasRetenciones,
  type DependenciasDelEstado,
  type LineaConEstado,
} from './estado-de-las-retenciones.js';

export interface DependenciasDeLaLista extends DependenciasDelEstado {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
}

/** Primero lo urgente y, después, lo que lleva más tiempo retenido. */
const porUrgencia = (a: LineaConEstado, b: LineaConEstado): number =>
  Number(b.estado.urgente) - Number(a.estado.urgente) ||
  a.linea.fechaDeDevengo.localeCompare(b.linea.fechaDeDevengo) ||
  a.linea.lineaId.localeCompare(b.linea.lineaId);

/**
 * Lo retenido para terceros que todavía no se entrega (§43.6). Sale de las líneas, no de las órdenes vigentes. Sin
 * `planilla.embargos.ver` los embargos no salen y, sin `planilla.montos.ver`, las cifras van en nulo.
 */
export class ListarRetencionesPorEntregar {
  constructor(private readonly dependencias: DependenciasDeLaLista) {}

  /** @throws PlanillaFueraDeAlcance si de alguna persona no se ven todas sus órdenes. */
  ejecutar(operador: Operador, vista: VistaDeDescuentos): Promise<RetencionesPorEntregarDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const opciones = { conEmbargos: vista.verEmbargos };
      const estado = await estadoDeLasRetenciones(this.dependencias, operador, opciones);
      const hoy = await this.dependencias.reloj.hoy(operador);
      const cifra = cifraSegun(vista.verMontos);
      const pendientes = estado.lineas.filter((linea) => linea.estado.porPagar > 0).sort(porUrgencia);
      return {
        lineas: pendientes.map((linea) => aRetencionDto(linea, { hoy, cifra })),
        totalPorPagar: cifra(pendientes.reduce((suma, linea) => suma + linea.estado.porPagar, 0)),
        incompleto: estado.incompleto,
        sinExcepcion: estado.sinExcepcion,
      };
    });
  }
}
