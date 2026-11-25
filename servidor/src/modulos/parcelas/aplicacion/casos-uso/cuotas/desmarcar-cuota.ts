import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuotaDeRentaDto } from '../../dto/cuota.dto.js';
import {
  anunciarCuota,
  cuotaExistente,
  RECURSO_DE_CUOTAS,
  type DependenciasDeCuotas,
} from './dependencias-de-cuotas.js';

export class DesmarcarCuota {
  constructor(private readonly dependencias: DependenciasDeCuotas) {}

  /**
   * Devuelve a pendiente una cuota marcada por error; la auditoría (`devolver`) guarda cómo estaba, con su referencia.
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws CuotaNoDocumentada si no está documentada.
   */
  ejecutar(operador: Operador, cuotaId: string): Promise<CuotaDeRentaDto> {
    const { unidadDeTrabajo, cuotas, consultasDeCuotas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cuota = await cuotaExistente(cuotas, cuotaId);
      const anterior = await consultasDeCuotas.obtener(cuotaId);
      cuota.desmarcar();
      await cuotas.guardar(cuota);
      await auditoria.registrar({ recurso: RECURSO_DE_CUOTAS, registroId: cuotaId, accion: 'devolver', anterior });
      await anunciarCuota(this.dependencias, { operador, cuota });
      return consultasDeCuotas.obtener(cuotaId);
    });
  }
}
