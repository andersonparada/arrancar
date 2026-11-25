import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuotaDeRentaDto, SolicitudDeOmisionDeCuota } from '../../dto/cuota.dto.js';
import {
  anunciarCuota,
  cuotaExistente,
  RECURSO_DE_CUOTAS,
  type DependenciasDeCuotas,
} from './dependencias-de-cuotas.js';

interface OmisionDeCuota {
  cuotaId: string;
  solicitud: SolicitudDeOmisionDeCuota;
}

export class OmitirCuota {
  constructor(private readonly dependencias: DependenciasDeCuotas) {}

  /**
   * Deja la cuota fuera del calendario con su motivo (renta condonada, por ejemplo); la auditoría (`anular`) guarda
   * cómo estaba.
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws CuotaNoPendiente si ya está documentada u omitida.
   * @throws DatoInvalido si falta el motivo.
   */
  ejecutar(operador: Operador, { cuotaId, solicitud }: OmisionDeCuota): Promise<CuotaDeRentaDto> {
    const { unidadDeTrabajo, cuotas, consultasDeCuotas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cuota = await cuotaExistente(cuotas, cuotaId);
      const anterior = await consultasDeCuotas.obtener(cuotaId);
      cuota.omitir({ motivo: solicitud.motivo, usuarioId: operador.usuarioId, cuando: new Date() });
      await cuotas.guardar(cuota);
      await auditoria.registrar({
        recurso: RECURSO_DE_CUOTAS,
        registroId: cuotaId,
        accion: 'anular',
        anterior,
        motivo: solicitud.motivo,
      });
      await anunciarCuota(this.dependencias, { operador, cuota });
      return consultasDeCuotas.obtener(cuotaId);
    });
  }
}
