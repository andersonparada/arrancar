import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { medioDePagoExistente, type DependenciasDeMediosDePago } from './dependencias-de-medios-de-pago.js';

export class EliminarMedioDePago {
  constructor(private readonly dependencias: DependenciasDeMediosDePago) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws MedioDeSistemaProtegido si es uno de los cuatro de sistema.
   * @throws RecursoEnUso si hay pagos con él (la base de datos lo impide).
   */
  ejecutar(operador: Operador, medioDePagoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const medioDePago = await medioDePagoExistente(repositorio, medioDePagoId);
      medioDePago.exigirEliminable();
      const anterior = await consultas.obtener(medioDePagoId);
      await repositorio.eliminar(medioDePago);
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.medios-de-pago',
        registroId: medioDePagoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
