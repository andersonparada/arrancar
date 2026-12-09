import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirPermisoDeControl,
  formaExistente,
  type DependenciasDeFormas,
  type PermisosParaForma,
} from '../../apoyo/formas/dependencias-de-formas.js';
import { FormaConVentas } from '../../errores-de-forma.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface BajaDeForma extends PermisosParaForma {
  formaId: string;
}

export class EliminarForma extends CasoDeUsoConFuncion<BajaDeForma, void> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeFormas) {
    super(dependencias.guardia);
  }

  /**
   * Solo una forma sin ventas. Sus numeraciones sin uso se eliminan en la misma transacción (la llave con la clase de la
   * forma lo exige); todo queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado, AccesoDenegado o FormaConVentas.
   */
  protected async correr(operador: Operador, { formaId, ...permisos }: BajaDeForma): Promise<void> {
    const { repositorio, consultas, referencias, auditoria } = this.dependencias;
    const forma = await formaExistente(repositorio, formaId);
    await exigirPermisoDeControl(referencias, operador.empresaId, permisos);
    const anterior = await consultas.obtener(formaId);
    await this.eliminarNumeraciones(formaId);
    await repositorio.eliminar(forma);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.formas',
      registroId: formaId,
      accion: 'eliminar',
      anterior,
    });
  }

  private async eliminarNumeraciones(formaId: string): Promise<void> {
    const { numeraciones, consultasDeNumeraciones, auditoria } = this.dependencias;
    const propias = await numeraciones.deLaForma(formaId);
    for (const numeracion of propias) {
      if (await numeraciones.enUso(numeracion.id)) throw new FormaConVentas();
    }
    for (const numeracion of propias) {
      const anterior = await consultasDeNumeraciones.obtener(numeracion.id.valor);
      await numeraciones.eliminar(numeracion);
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.numeraciones',
        registroId: numeracion.id.valor,
        accion: 'eliminar',
        anterior,
      });
    }
  }
}
