import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { EstadoDeLaSolicitudFel } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: RepositorioDeSolicitudes;
}

export class ObtenerEstadoDeSolicitud {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { solicitudId }: { solicitudId: string }): Promise<EstadoDeLaSolicitudFel> {
    const { unidadDeTrabajo, solicitudes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const una = await solicitudes.buscar(solicitudId);
      if (!una) throw new RecursoNoEncontrado('La solicitud');
      const { operacion, estado, autorizacion, serie, numero, motivoDeRechazo } = una;
      return { solicitudId, operacion, estado, autorizacion, serie, numero, motivoDeRechazo };
    });
  }
}
