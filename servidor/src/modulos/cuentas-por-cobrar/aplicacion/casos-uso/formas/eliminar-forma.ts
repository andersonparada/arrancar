import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirPermisoDeControl,
  formaExistente,
  type DependenciasDeFormas,
  type PermisosParaForma,
} from './dependencias-de-formas.js';
import { FormaConVentas } from '../../errores-de-forma.js';

interface BajaDeForma extends PermisosParaForma {
  formaId: string;
}

export class EliminarForma {
  constructor(private readonly dependencias: DependenciasDeFormas) {}

  /**
   * Solo una forma sin ventas. Sus numeraciones sin uso se eliminan en la misma transacción (la llave con la clase de la
   * forma lo exige); todo queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado, AccesoDenegado o FormaConVentas.
   */
  ejecutar(operador: Operador, { formaId, ...permisos }: BajaDeForma): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, referencias, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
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
