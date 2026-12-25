import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import { RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  fichaDe,
  RECURSO_DE_TRABAJADORES,
  relacionExistente,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';
import { ubicarNovedadesDeDescuentos } from './novedades-de-descuentos-de-la-persona.js';

export class AnularTerminacion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Reabre la última relación si no hay planillas posteriores a su fecha de fin: vuelve a regir su última condición.
   * Queda en la auditoría permanente con la relación como estaba terminada.
   * @throws RelacionEnOtroEstado si la relación sigue vigente, tiene un finiquito vigente, hay planillas posteriores o la persona tiene otra relación.
   */
  ejecutar(
    operador: Operador,
    { trabajadorId, vista }: { trabajadorId: string; vista: VistaDelTrabajador },
  ): Promise<FichaDeTrabajador> {
    const { unidadDeTrabajo, trabajadores, relaciones, consultas, auditoria, bloquearPersonas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await bloquearPersonas([trabajadorId]);
      const trabajador = await trabajadorExistente(trabajadores, trabajadorId);
      const relacion = await relacionExistente(relaciones, trabajadorId);
      await this.exigirReabrible(trabajadorId, relacion);
      const anterior = (await consultas.relacionesDe(trabajadorId)).find(({ id }) => id === relacion.id.valor);
      await this.reabrir(trabajador, relacion);
      await ubicarNovedadesDeDescuentos(this.dependencias, operador, trabajadorId);
      await auditoria.registrar({
        recurso: RECURSO_DE_TRABAJADORES,
        registroId: trabajadorId,
        accion: 'reabrir',
        anterior,
      });
      return fichaDe(this.dependencias, operador, { trabajadorId, vista });
    });
  }

  private async exigirReabrible(trabajadorId: string, relacion: RelacionLaboral): Promise<void> {
    const { fechaDeFin } = relacion.instantanea();
    if (fechaDeFin === null) throw new RelacionEnOtroEstado('La relación laboral sigue vigente.');
    if (await this.dependencias.uso.finiquitoVigenteDe(relacion.id.valor)) {
      throw new RelacionEnOtroEstado('La relación tiene un finiquito vigente: anule su planilla antes de reabrirla.');
    }
    if (await this.dependencias.uso.planillaPosterior(trabajadorId, fechaDeFin)) {
      throw new RelacionEnOtroEstado('Ya hay planillas posteriores a la fecha de fin: no se puede reabrir.');
    }
  }

  /** La relación vuelve a regir con su última condición y la persona vuelve a estar activa. */
  private async reabrir(trabajador: Trabajador, relacion: RelacionLaboral): Promise<void> {
    const { relaciones, condiciones, trabajadores } = this.dependencias;
    relacion.reabrir();
    await relaciones.guardar(relacion);
    const ultima = await condiciones.ultimaDe(relacion.id.valor);
    if (ultima) {
      ultima.fijarVigenteHasta(null);
      await condiciones.guardarVigencia(ultima);
    }
    trabajador.marcarActivo(true);
    await trabajadores.guardar(trabajador);
  }
}
