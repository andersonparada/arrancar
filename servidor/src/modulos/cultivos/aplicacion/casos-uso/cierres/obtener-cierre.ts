import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import type { CierreDeCicloDto, VistaDeCierres } from '../../dto/cierre.dto.js';
import type { ConsultasDeCierres } from '../../puertos/cierres.js';

export class ObtenerCierre {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeCierres }) {}

  /**
   * El cierre vigente del ciclo, o el último que se revirtió: es dinero, así que exige `cultivos.costos.ver`.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si el ciclo nunca se cerró o el operador no lo ve.
   */
  ejecutar(operador: Operador, entrada: { cicloId: string; vista: VistaDeCierres }): Promise<CierreDeCicloDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!entrada.vista.verCostos) throw new SinPermisoDeCostos();
      const cierre = await consultas.deCiclo(entrada.cicloId);
      if (!cierre) throw new RecursoNoEncontrado('El cierre del ciclo');
      return cierre;
    });
  }
}
