import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cerrar } from '../../../dominio/cierre.js';
import type { EstadoDelCierreDto, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { estadoDelCierre, type DependenciasDelCierre } from './dependencias-del-cierre.js';

export class CerrarGanaderia {
  constructor(private readonly dependencias: DependenciasDelCierre) {}

  /**
   * Cierra Ganadería hasta una fecha posterior a la vigente y no futura: desde entonces nada que cambie las
   * existencias de esa fecha hacia atrás se puede registrar ni corregir. Queda en la auditoría.
   * @throws FechaDeCierreInvalida si la fecha es futura o no es posterior a la vigente.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeCierre): Promise<EstadoDelCierreDto> {
    const { unidadDeTrabajo, cierres, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await estadoDelCierre(cierres);
      const hoy = await reloj.hoy(operador);
      const nuevo = await cierres.agregar(cerrar({ vigente: anterior.cerradoHasta, fecha: solicitud.fecha, hoy }));
      await auditoria.registrar({ recurso: 'ganaderia.periodos', registroId: nuevo.id, accion: 'cerrar', anterior });
      return estadoDelCierre(cierres);
    });
  }
}
