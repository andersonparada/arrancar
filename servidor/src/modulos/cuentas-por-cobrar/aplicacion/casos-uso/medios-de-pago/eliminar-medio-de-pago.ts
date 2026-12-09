import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  medioDePagoExistente,
  type DependenciasDeMediosDePago,
} from '../../apoyo/medios-de-pago/dependencias-de-medios-de-pago.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class EliminarMedioDePago extends CasoDeUsoConFuncion<string, void> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeMediosDePago) {
    super(dependencias.guardia);
  }

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws MedioDeSistemaProtegido si es uno de los cuatro de sistema.
   * @throws RecursoEnUso si hay pagos con él (la base de datos lo impide).
   */
  protected async correr(operador: Operador, medioDePagoId: string): Promise<void> {
    const { repositorio, consultas, auditoria } = this.dependencias;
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
  }
}
