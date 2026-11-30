import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cajaExistente, type DependenciasDeCajas } from './dependencias-de-cajas.js';

export class EliminarCaja {
  constructor(private readonly dependencias: DependenciasDeCajas) {}

  /**
   * Quedan en la auditoría la caja como estaba y los usuarios que tenían acceso (sus accesos se borran con ella).
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws CajaDirectaIntocable si es la caja directa.
   * @throws RecursoEnUso si algo la usa, como un turno o una venta (la base de datos lo impide): entonces se inactiva.
   */
  ejecutar(operador: Operador, cajaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, accesos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const caja = await cajaExistente(repositorio, { id: cajaId, modo: 'actualizar' });
      caja.exigirQueSeaEditable();
      const anterior = await consultas.obtener(cajaId);
      const usuariosConAcceso = await accesos.usuariosConAcceso(cajaId);
      await repositorio.eliminar(caja);
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.cajas',
        registroId: cajaId,
        accion: 'eliminar',
        anterior: { ...anterior, usuariosConAcceso },
      });
    });
  }
}
