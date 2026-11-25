import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DeterioroDto, FiltrosDeDeterioros } from '../../dto/deterioro.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { DependenciasDeDeterioros } from './dependencias-de-deterioros.js';

/**
 * Sin `costos.ver`, el deterioro no lleva dinero: ni el monto, ni el VNR, ni la estimación (INV-A7). Sin alcance a todas
 * las bodegas tampoco lleva la existencia de la empresa (la cantidad evaluada) ni los valores que salen de ella.
 */
export function recortarSegunLaVista(deterioro: DeterioroDto, vista: VistaDelKardex): DeterioroDto {
  if (vista.verCostos && vista.veTodasLasBodegas) return deterioro;
  const { estimacionVigente: _estimacion, ...sinEstimacion } = deterioro;
  const sinSaldos = vista.veTodasLasBodegas ? sinEstimacion : { ...sinEstimacion, cantidadEvaluada: null };
  return { ...sinSaldos, monto: null, valorNetoRealizableUnitario: null };
}

/** La lista de deterioros y reversiones de la empresa (con `deterioros.ver`); sin `costos.ver`, sin dinero. */
export class ListarDeterioros {
  constructor(private readonly dependencias: DependenciasDeDeterioros) {}

  ejecutar(operador: Operador, filtros: FiltrosDeDeterioros, vista: VistaDelKardex): Promise<DeterioroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listar(filtros)).map((d) => recortarSegunLaVista(d, vista)),
    );
  }
}

/** Un deterioro o reversión con su cálculo; sin `costos.ver`, sin dinero. */
export class ObtenerDeterioro {
  constructor(private readonly dependencias: DependenciasDeDeterioros) {}

  /** @throws RecursoNoEncontrado si no existe. */
  ejecutar(operador: Operador, deterioroId: string, vista: VistaDelKardex): Promise<DeterioroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      recortarSegunLaVista(await consultas.obtener(deterioroId), vista),
    );
  }
}
