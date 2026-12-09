import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { TerminacionDeRelacion } from '../../../dominio/datos-de-relacion.js';
import { RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  fichaDe,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

interface Terminacion {
  trabajadorId: string;
  terminacion: TerminacionDeRelacion;
  vista: VistaDelTrabajador;
}

export class TerminarRelacion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Termina la relación vigente: cierra su condición vigente en la fecha de fin y deja a la persona fuera de las
   * planillas siguientes. Queda en la auditoría permanente con la relación como estaba.
   * @throws RelacionEnOtroEstado si no hay relación vigente o la condición vigente empieza después de la fecha de fin.
   * @throws TrabajadorInvalido si la fecha o la causa no valen.
   */
  ejecutar(operador: Operador, { trabajadorId, terminacion, vista }: Terminacion): Promise<FichaDeTrabajador> {
    const { unidadDeTrabajo, trabajadores, relaciones, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const trabajador = await trabajadorExistente(trabajadores, trabajadorId);
      const relacion = await relaciones.vigenteDe(trabajadorId);
      if (!relacion) throw new RelacionEnOtroEstado('La persona no tiene una relación laboral vigente.');
      const anterior = (await consultas.relacionesDe(trabajadorId)).find(({ id }) => id === relacion.id.valor);
      relacion.terminar(terminacion);
      await this.cerrarCondicionVigente(relacion.id.valor, terminacion.fechaDeFin);
      await relaciones.guardar(relacion);
      trabajador.marcarActivo(false);
      await trabajadores.guardar(trabajador);
      await auditoria.registrar({
        recurso: RECURSO_DE_TRABAJADORES,
        registroId: trabajadorId,
        accion: 'cerrar',
        anterior,
      });
      return fichaDe(this.dependencias, operador, { trabajadorId, vista });
    });
  }

  /** La condición vigente rige hasta la fecha de fin de la relación. */
  private async cerrarCondicionVigente(relacionId: string, fechaDeFin: string): Promise<void> {
    const vigente = await this.dependencias.condiciones.vigenteDe(relacionId);
    if (!vigente) return;
    if (vigente.instantanea().vigenteDesde > fechaDeFin) {
      throw new RelacionEnOtroEstado('La condición vigente empieza después de la fecha de fin.');
    }
    vigente.fijarVigenteHasta(fechaDeFin);
    await this.dependencias.condiciones.guardar(vigente);
  }
}
