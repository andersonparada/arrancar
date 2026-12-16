import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TrabajadorConRegistrosQueConservar } from '../../../dominio/errores-de-trabajador.js';
import { RastroDeIntentosDeEliminacion } from './rastro-de-intentos-de-eliminacion.js';
import {
  fichaParaAuditar,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

export class EliminarTrabajador {
  private readonly rastro: RastroDeIntentosDeEliminacion;

  constructor(private readonly dependencias: DependenciasDeTrabajadores) {
    this.rastro = new RastroDeIntentosDeEliminacion(dependencias);
  }

  /**
   * Elimina la ficha con sus relaciones y condiciones, solo si no tiene registros que conservar: recibos, saldo inicial o
   * una protección registrada (si los tiene, se termina o inactiva su relación). La protección se revisa al final y todas las
   * causas responden lo mismo; un rechazo por protección deja su rastro `intento_de_eliminar`.
   * Queda en la auditoría permanente con la ficha completa, con la cuenta enmascarada.
   * @throws RecursoNoEncontrado si no existe o el usuario no lo ve.
   * @throws TrabajadorConRegistrosQueConservar si tiene recibos, saldo inicial o un registro protegido (sin decir cuál).
   */
  ejecutar(operador: Operador, trabajadorId: string): Promise<void> {
    return this.rastro.conRastro(operador, trabajadorId, () =>
      this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.eliminar(trabajadorId)),
    );
  }

  private async eliminar(trabajadorId: string): Promise<void> {
    const { trabajadores, relaciones, condiciones, auditoria } = this.dependencias;
    const trabajador = await trabajadorExistente(trabajadores, trabajadorId);
    await this.exigirSinRegistrosQueConservar(trabajadorId);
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
  }

  /** La protección se revisa al final, después de las demás causas, para no servir de oráculo. */
  private async exigirSinRegistrosQueConservar(trabajadorId: string): Promise<void> {
    const { uso, proteccion } = this.dependencias;
    const conRecibos = await uso.trabajadorConRecibos(trabajadorId);
    const conSaldo = await uso.trabajadorConSaldoInicial(trabajadorId);
    const protecciones = await proteccion.conRegistro([trabajadorId]);
    if (conRecibos || conSaldo || protecciones.length > 0) throw new TrabajadorConRegistrosQueConservar(protecciones);
  }
}
