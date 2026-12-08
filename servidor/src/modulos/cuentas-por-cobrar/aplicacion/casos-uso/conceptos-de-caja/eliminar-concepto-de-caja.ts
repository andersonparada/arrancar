import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  conceptoDeCajaExistente,
  type DependenciasDeConceptosDeCaja,
} from '../../apoyo/conceptos-de-caja/dependencias-de-conceptos-de-caja.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class EliminarConceptoDeCaja extends CasoDeUsoConFuncion<string, void> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeConceptosDeCaja) {
    super(dependencias.guardia);
  }

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si hay movimientos de caja con él (la base de datos lo impide).
   */
  protected async correr(operador: Operador, conceptoDeCajaId: string): Promise<void> {
    const { repositorio, consultas, auditoria } = this.dependencias;
    const conceptoDeCaja = await conceptoDeCajaExistente(repositorio, conceptoDeCajaId);
    const anterior = await consultas.obtener(conceptoDeCajaId);
    await repositorio.eliminar(conceptoDeCaja);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.conceptos-de-caja',
      registroId: conceptoDeCajaId,
      accion: 'eliminar',
      anterior,
    });
  }
}
