import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TrabajadorConRegistroProtegido } from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import { TrabajadorConRecibos, TrabajadorConSaldoInicial } from '../../../dominio/errores-de-trabajador.js';
import {
  fichaParaAuditar,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

export class EliminarTrabajador {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Elimina la ficha con sus relaciones y condiciones, solo si no tiene recibos (si los tiene, se termina su relación).
   * Queda en la auditoría permanente con la ficha completa, con la cuenta enmascarada.
   * @throws RecursoNoEncontrado si no existe o el usuario no lo ve.
   * @throws TrabajadorConRecibos si ya tiene recibos.
   * @throws TrabajadorConSaldoInicial si tiene saldo inicial: ese se elimina antes, con auditoría y la carga abierta.
   * @throws TrabajadorConRegistroProtegido si tiene un registro que se conserva (genérico, sin decir cuál).
   */
  ejecutar(operador: Operador, trabajadorId: string): Promise<void> {
    const { unidadDeTrabajo, trabajadores, relaciones, condiciones, uso, proteccion, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const trabajador = await trabajadorExistente(trabajadores, trabajadorId);
      if (await uso.trabajadorConRecibos(trabajadorId)) throw new TrabajadorConRecibos();
      if (await uso.trabajadorConSaldoInicial(trabajadorId)) throw new TrabajadorConSaldoInicial();
      if ((await proteccion.conRegistro([trabajadorId])).length > 0) throw new TrabajadorConRegistroProtegido();
      const anterior = await fichaParaAuditar(this.dependencias, trabajadorId);
      await condiciones.eliminarTodasDe(trabajadorId);
      await relaciones.eliminarTodasDe(trabajadorId);
      await trabajadores.eliminar(trabajador);
      await auditoria.registrar({
        recurso: RECURSO_DE_TRABAJADORES,
        registroId: trabajadorId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
