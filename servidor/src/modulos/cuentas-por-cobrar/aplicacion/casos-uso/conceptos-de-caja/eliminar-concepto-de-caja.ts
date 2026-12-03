import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { conceptoDeCajaExistente, type DependenciasDeConceptosDeCaja } from './dependencias-de-conceptos-de-caja.js';

export class EliminarConceptoDeCaja {
  constructor(private readonly dependencias: DependenciasDeConceptosDeCaja) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si hay movimientos de caja con él (la base de datos lo impide).
   */
  ejecutar(operador: Operador, conceptoDeCajaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conceptoDeCaja = await conceptoDeCajaExistente(repositorio, conceptoDeCajaId);
      const anterior = await consultas.obtener(conceptoDeCajaId);
      await repositorio.eliminar(conceptoDeCaja);
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.conceptos-de-caja',
        registroId: conceptoDeCajaId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
