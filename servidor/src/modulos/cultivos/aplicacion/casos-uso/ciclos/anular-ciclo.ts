import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CicloDto, SolicitudDeAnulacionDeCiclo } from '../../dto/ciclo.dto.js';
import { comprobarAsociadosDelPrincipal } from './comprobar-asociados-del-principal.js';
import { cicloExistente, type DependenciasDeCiclos } from './dependencias-de-ciclos.js';

export class AnularCiclo {
  constructor(private readonly dependencias: DependenciasDeCiclos) {}

  /**
   * Anula el ciclo (queda en la auditoría con cómo estaba). Un ciclo anulado deja de ocupar sus parcelas. Hoy solo hay
   * siembra que anular: cuando existan labores y costos, CU-3 suma aquí el rechazo del ciclo con movimientos.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CicloNoAbierto si ya está cerrado o anulado.
   * @throws CicloInvalido si falta el motivo.
   * @throws CicloConAsociadosAbiertos si tiene ciclos asociados abiertos.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; solicitud: SolicitudDeAnulacionDeCiclo },
  ): Promise<CicloDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloExistente(repositorio, entrada.cicloId);
      const anterior = await consultas.obtener(entrada.cicloId);
      await comprobarAsociadosDelPrincipal(this.dependencias.referencias, { cicloId: entrada.cicloId, parcelas: [] });
      ciclo.anular({ fecha: await reloj.hoy(operador), motivo: entrada.solicitud.motivo });
      await repositorio.guardar(ciclo);
      await auditoria.registrar({
        recurso: 'cultivos.ciclos',
        registroId: entrada.cicloId,
        accion: 'anular',
        anterior,
        motivo: entrada.solicitud.motivo.trim(),
      });
      return consultas.obtener(entrada.cicloId);
    });
  }
}
