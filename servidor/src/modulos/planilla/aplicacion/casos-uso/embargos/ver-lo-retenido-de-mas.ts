import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaDeMas } from '../../../dominio/embargos/de-mas.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { loDeMasDe, loDeMasDeTodas } from './medir-lo-de-mas.js';

/** Una línea de lo retenido de más, con el dinero como texto. */
export function lineaDeMasDto(linea: LineaDeMas) {
  const { lineaId, periodoDesde, periodoHasta, fechaDeDevengo, causa, impedimento } = linea;
  return {
    lineaId,
    periodoDesde,
    periodoHasta,
    fechaDeDevengo,
    causa,
    impedimento,
    retenido: deCentavos(linea.retenido),
    correcto: linea.correcto === null ? null : deCentavos(linea.correcto),
    deMas: deCentavos(linea.deMas),
    devolvible: deCentavos(linea.devolvible),
    entregadoDeMas: deCentavos(linea.entregadoDeMas),
  };
}

type Datos = { descuentoId: string; vista: VistaDeDescuentos };

export class VerLoRetenidoDeMas {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Lo retenido y lo entregado de más de una orden, línea por línea, con lo que hoy se puede devolver.
   * @throws EmbargosSinPermiso, MontosSinPermiso o RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, { descuentoId, vista }: Datos) {
    exigirPermisosDeEmbargos(vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await ubicacionDeLaOrden(this.dependencias.descuentos, descuentoId);
      const { lineas } = await loDeMasDe(this.dependencias, operador, { descuentoId });
      return { lineas: lineas.map(lineaDeMasDto) };
    });
  }
}

export class VerTodoLoRetenidoDeMas {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Lo de más de todas las órdenes que se ven, en una sola lectura: la pantalla de lo retenido no pide una por orden.
   * @throws EmbargosSinPermiso o MontosSinPermiso.
   */
  ejecutar(operador: Operador, vista: VistaDeDescuentos) {
    exigirPermisosDeEmbargos(vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const lineas = await loDeMasDeTodas(this.dependencias, operador);
      return { lineas: lineas.map(lineaDeMasDto) };
    });
  }
}
