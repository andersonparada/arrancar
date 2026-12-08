import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cajaExistente, type DependenciasDeCajas } from '../../apoyo/cajas/dependencias-de-cajas.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export class EliminarCaja extends CasoDeUsoConFuncion<string, void> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeCajas) {
    super(dependencias.guardia);
  }

  /**
   * Quedan en la auditoría la caja como estaba y los usuarios que tenían acceso (sus accesos se borran con ella).
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws CajaDirectaIntocable si es la caja directa.
   * @throws RecursoEnUso si algo la usa, como un turno o una venta (la base de datos lo impide): entonces se inactiva.
   */
  protected async correr(operador: Operador, cajaId: string): Promise<void> {
    const { repositorio, consultas, accesos, auditoria } = this.dependencias;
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
  }
}
