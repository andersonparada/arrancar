import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DuenoDeSolicitud } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { RepositorioDeSolicitudes, ResolucionDelRechazo } from '../../puertos/repositorio-de-solicitudes.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: Pick<RepositorioDeSolicitudes, 'resolverRechazadas'>;
}

/** La auditoría la deja quien manda: aquí solo deja de pedir que alguien haga algo. */
export class ResolverRechazada {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, datos: DuenoDeSolicitud & ResolucionDelRechazo): Promise<void> {
    const { unidadDeTrabajo, solicitudes } = this.dependencias;
    const dueno = { recursoDueno: datos.recurso, documentoDuenoId: datos.documentoId, operacion: 'emitir' as const };
    return unidadDeTrabajo.ejecutar(operador, () => solicitudes.resolverRechazadas(dueno, datos));
  }
}
