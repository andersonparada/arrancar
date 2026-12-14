import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { reabrir } from '../../../dominio/cierre.js';
import type { EstadoDelCierreDto, SolicitudDeReapertura } from '../../dto/cierre.dto.js';
import { estadoDelCierre, type DependenciasDelCierre } from './dependencias-del-cierre.js';

export class ReabrirGanaderia {
  constructor(private readonly dependencias: DependenciasDelCierre) {}

  /**
   * Mueve la fecha de cierre hacia atrás con un motivo, para corregir lo que quedó cerrado; queda en la auditoría
   * (recurso permanente) con el cierre como estaba.
   * @throws FechaDeCierreInvalida si no hay cierre o la fecha no es anterior a la vigente.
   * @throws MotivoDeReaperturaInvalido si el motivo no lleva de 10 a 300 caracteres.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeReapertura): Promise<EstadoDelCierreDto> {
    const { unidadDeTrabajo, cierres, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await estadoDelCierre(cierres);
      const cambio = reabrir({ vigente: anterior.cerradoHasta, ...solicitud });
      const nuevo = await cierres.agregar(cambio);
      const { motivo } = cambio;
      await auditoria.registrar({
        recurso: 'ganaderia.periodos',
        registroId: nuevo.id,
        accion: 'reabrir',
        anterior,
        motivo,
      });
      return estadoDelCierre(cierres);
    });
  }
}
