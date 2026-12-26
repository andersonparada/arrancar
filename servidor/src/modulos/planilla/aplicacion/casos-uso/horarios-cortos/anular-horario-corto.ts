import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { HorarioCortoInvalido } from '../../../dominio/horarios-cortos/horario-corto.js';
import { cuadrillaExistente } from '../cuadrillas/dependencias-de-cuadrillas.js';
import { RECURSO_DE_HORARIOS, type DependenciasDeHorarios } from './dependencias-de-horarios.js';

export class AnularHorarioCorto {
  constructor(private readonly dependencias: DependenciasDeHorarios) {}

  /**
   * Deja sin efecto un horario; los días ya anotados conservan el suyo.
   * @throws RecursoNoEncontrado, HorarioCortoInvalido si ya estaba anulado.
   */
  ejecutar(operador: Operador, { id, motivo }: { id: string; motivo: string }): Promise<void> {
    const { unidadDeTrabajo, horarios, cuadrillas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const antes = await horarios.buscar(id);
      if (!antes) throw new RecursoNoEncontrado('El horario');
      if (antes.cuadrillaId) await cuadrillaExistente(cuadrillas, antes.cuadrillaId);
      if (antes.estado === 'anulado') throw new HorarioCortoInvalido('Ese horario ya está anulado.');
      await horarios.anular(id, { usuarioId: operador.usuarioId, motivo });
      const registro = { recurso: RECURSO_DE_HORARIOS, registroId: id, motivo };
      await auditoria.registrar({ ...registro, accion: 'anular', anterior: antes });
    });
  }
}
