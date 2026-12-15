import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CicloDto, SolicitudDeAnulacionDeCiclo } from '../../dto/ciclo.dto.js';
import { FormacionDePlantacionVigente } from '../../../dominio/errores-de-ciclos.js';
import { CicloEnDivisionVigente } from '../../../dominio/errores-de-divisiones.js';
import { CicloConMovimientos } from '../../../dominio/errores-de-labores.js';
import { comprobarAsociadosDelPrincipal } from './comprobar-asociados-del-principal.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { cicloExistente, type DependenciasDeCiclos } from './dependencias-de-ciclos.js';

export class AnularCiclo {
  constructor(private readonly dependencias: DependenciasDeCiclos) {}

  /**
   * Anula el ciclo (queda en la auditoría con cómo estaba). Un ciclo anulado deja de ocupar sus parcelas. Un ciclo con labores
   * vigentes o con saldo en el auxiliar de costos no se anula: primero se anula lo registrado (la anulación de una
   * labor deja la fila contraria, y con el saldo en cero el ciclo ya se puede anular).
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CicloNoAbierto si ya está cerrado o anulado.
   * @throws CicloInvalido si falta el motivo.
   * @throws CicloConMovimientos si tiene labores vigentes o un saldo de costos distinto de cero.
   * @throws CicloConAsociadosAbiertos si tiene ciclos asociados abiertos.
   * @throws CicloEnDivisionVigente si es el origen o el nuevo de una división vigente (se anula la división).
   * @throws FormacionDePlantacionVigente si es el ciclo de formación de una plantación en formación.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; solicitud: SolicitudDeAnulacionDeCiclo },
  ): Promise<CicloDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloExistente(repositorio, entrada.cicloId);
      await this.comprobarPertenencia(ciclo);
      if (await this.dependencias.referencias.cicloTieneMovimientos(entrada.cicloId))
        throw new CicloConMovimientos('anular');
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

  private async comprobarPertenencia(ciclo: Ciclo): Promise<void> {
    await this.comprobarFormacion(ciclo);
    const { referencias } = this.dependencias;
    if (await referencias.estaEnDivisionVigente(ciclo.instantanea().id.valor)) throw new CicloEnDivisionVigente();
  }

  private async comprobarFormacion(ciclo: Ciclo): Promise<void> {
    const { clase, plantacionId } = ciclo.instantanea();
    if (clase !== 'formacion' || !plantacionId) return;
    const plantacion = await this.dependencias.referencias.plantacion(plantacionId);
    if (plantacion?.estado === 'en_formacion') throw new FormacionDePlantacionVigente();
  }
}
