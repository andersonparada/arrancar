import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Trabajador } from '../../../dominio/trabajador.js';
import {
  BorradoImpedidoPorReferencias,
  TrabajadorConRegistrosQueConservar,
} from '../../../dominio/errores-de-trabajador.js';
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
   * Elimina la ficha con sus relaciones y condiciones, solo si no tiene registros que conservar: recibos, saldo inicial,
   * novedades, descuentos programados, lo que cuelgue de ella desde cualquier módulo o una protección registrada (si los
   * tiene, se termina o inactiva su relación). Todas las causas responden lo mismo, con el mismo estado y el mismo cuerpo;
   * un rechazo por protección deja además su rastro `intento_de_eliminar`.
   * Queda en la auditoría permanente con la ficha completa, con la cuenta enmascarada.
   * @throws RecursoNoEncontrado si no existe o el usuario no lo ve.
   * @throws TrabajadorConRegistrosQueConservar si tiene algo que conservar (sin decir qué).
   */
  ejecutar(operador: Operador, trabajadorId: string): Promise<void> {
    return this.rastro.conRastro(operador, trabajadorId, () =>
      this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.eliminar(trabajadorId)),
    );
  }

  private async eliminar(trabajadorId: string): Promise<void> {
    const { trabajadores, auditoria } = this.dependencias;
    const trabajador = await trabajadorExistente(trabajadores, trabajadorId);
    await this.exigirSinRecibosNiSaldo(trabajadorId);
    const anterior = await fichaParaAuditar(this.dependencias, trabajadorId);
    const protecciones = await this.dependencias.proteccion.conRegistro([trabajadorId]);
    const bloqueada = await this.intentarBorrar(trabajador);
    if (protecciones.length > 0) throw new TrabajadorConRegistrosQueConservar(protecciones);
    if (bloqueada) throw new TrabajadorConRegistrosQueConservar();
    await auditoria.registrar({
      recurso: RECURSO_DE_TRABAJADORES,
      registroId: trabajadorId,
      accion: 'eliminar',
      anterior,
    });
  }

  /** Los recibos y el saldo inicial se revisan primero: son los registros que la ley manda conservar. */
  private async exigirSinRecibosNiSaldo(trabajadorId: string): Promise<void> {
    const { uso } = this.dependencias;
    const conRecibos = await uso.trabajadorConRecibos(trabajadorId);
    const conSaldo = await uso.trabajadorConSaldoInicial(trabajadorId);
    if (conRecibos || conSaldo) throw new TrabajadorConRegistrosQueConservar();
  }

  /**
   * Borra la ficha en un punto de guardado. Cualquier llave foránea que lo impida, venga de donde venga (los repositorios
   * la informan como `BorradoImpedidoPorReferencias`), lo deshace y se devuelve como «bloqueada»: no se traduce con mensajes
   * propios, que delatarían la causa. Los demás errores siguen.
   */
  private async intentarBorrar(trabajador: Trabajador): Promise<boolean> {
    const { condiciones, relaciones, trabajadores, unidadDeTrabajo } = this.dependencias;
    try {
      await unidadDeTrabajo.aislar(async () => {
        await condiciones.eliminarTodasDe(trabajador.id.valor);
        await relaciones.eliminarTodasDe(trabajador.id.valor);
        await trabajadores.eliminar(trabajador);
      });
      return false;
    } catch (error) {
      if (error instanceof BorradoImpedidoPorReferencias) return true;
      throw error;
    }
  }
}
